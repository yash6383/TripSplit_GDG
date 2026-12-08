"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Compass,
  Copy,
  Edit3,
  Loader2,
  Map as MapIcon,
  MapPin,
  Plus,
  RefreshCw,
  Route,
  Trash2,
  Users,
  Utensils,
} from "lucide-react";
import { toast } from "sonner";
import type {
  RouteLeg,
  TransportMode,
  Trip,
  TripMember,
  TripStop,
} from "@/types";
import type { GeocodingResult, RouteCalculationResult } from "@/types/route";
import {
  insertStopAt,
  reconcileRouteLegs,
  removeStopAndRebuild,
  reorderStops,
  summarizeItinerary,
} from "@/lib/itinerary/itinerary-logic";
import { getStopSuggestions } from "@/lib/itinerary/stop-suggestions";
import {
  formatDistance,
  formatDuration,
  isAutomatedRoutingMode,
  MAX_ITINERARY_STOPS,
} from "@/lib/maps/map-utils";
import { saveStopsAndLegsInSupabase } from "@/lib/itinerary/trip-service";
import { useTripRealtime } from "@/hooks/useTripRealtime";
import { LocationSearch } from "@/components/itinerary/LocationSearch";
import { TransportModeSelector } from "@/components/itinerary/TransportModeSelector";
import { TripMap } from "@/components/maps/TripMap";
import { TripWorkspaceNav } from "@/components/layout/trip-workspace-nav";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ItineraryWorkspaceProps {
  initialTrip: Trip;
  initialMembers: TripMember[];
  initialStops: TripStop[];
  initialLegs: RouteLeg[];
  isDemoMode: boolean;
  onReload?: () => Promise<void>;
}

export function ItineraryWorkspace({
  initialTrip,
  initialMembers,
  initialStops,
  initialLegs,
  isDemoMode,
  onReload,
}: ItineraryWorkspaceProps) {
  const [trip, setTrip] = useState<Trip>(initialTrip);
  const [stops, setStops] = useState<TripStop[]>(initialStops);
  const [legs, setLegs] = useState<RouteLeg[]>(initialLegs);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(
    initialStops[0]?.id ?? null
  );
  const [mobileView, setMobileView] = useState<"itinerary" | "map">("itinerary");

  // Add Stop state
  const [showAddStop, setShowAddStop] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<GeocodingResult | null>(
    null
  );
  const [stopNotes, setStopNotes] = useState("");
  const [insertAfterIdx, setInsertAfterIdx] = useState<number>(
    initialStops.length
  );

  // Edit Stop state
  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editDuration, setEditDuration] = useState("");
  const [editArrival, setEditArrival] = useState("");
  const [editDeparture, setEditDeparture] = useState("");

  // Saving & calculating state
  const [saving, setSaving] = useState(false);
  const [expandedSuggestionId, setExpandedSuggestionId] = useState<string | null>(
    null
  );
  const [calculatingLegIds, setCalculatingLegIds] = useState<Set<string>>(
    new Set()
  );

  const legsRef = useRef(legs);
  useEffect(() => {
    legsRef.current = legs;
  }, [legs]);

  const handleRemoteChange = useCallback(() => {
    if (onReload) {
      void onReload();
    }
  }, [onReload]);

  const { connectionStatus } = useTripRealtime(
    trip.id,
    !isDemoMode,
    handleRemoteChange
  );

  const calculateLegRoute = useCallback(
    async (
      leg: RouteLeg,
      fromStop: TripStop,
      toStop: TripStop
    ): Promise<RouteLeg> => {
      if (!isAutomatedRoutingMode(leg.transportMode)) {
        return {
          ...leg,
          distanceMeters: null,
          durationSeconds: null,
          geometry: null,
          routingProvider: "manual",
          routeStatus: "manual",
        };
      }

      setCalculatingLegIds((prev) => new Set(prev).add(leg.id));
      try {
        const res = await fetch("/api/route", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            from: {
              latitude: fromStop.latitude,
              longitude: fromStop.longitude,
            },
            to: {
              latitude: toStop.latitude,
              longitude: toStop.longitude,
            },
            transportMode: leg.transportMode,
          }),
        });

        const data = (await res.json()) as RouteCalculationResult;
        return {
          ...leg,
          distanceMeters: data.distanceMeters,
          durationSeconds: data.durationSeconds,
          geometry: data.geometry,
          routingProvider: data.provider,
          routeStatus: data.status,
        };
      } catch {
        return {
          ...leg,
          distanceMeters: null,
          durationSeconds: null,
          geometry: null,
          routingProvider: "osrm",
          routeStatus: "error",
        };
      } finally {
        setCalculatingLegIds((prev) => {
          const next = new Set(prev);
          next.delete(leg.id);
          return next;
        });
      }
    },
    []
  );

  // Auto-calculate any pending automated legs on load
  useEffect(() => {
    const pendingLegs = legsRef.current.filter(
      (l) => l.routeStatus === "pending" && isAutomatedRoutingMode(l.transportMode)
    );
    if (pendingLegs.length === 0) return;

    const stopMap = new Map(stops.map((s) => [s.id, s]));
    let cancelled = false;

    void (async () => {
      const updates = await Promise.all(
        pendingLegs.map(async (leg) => {
          const from = stopMap.get(leg.fromStopId);
          const to = stopMap.get(leg.toStopId);
          if (!from || !to) return leg;
          return calculateLegRoute(leg, from, to);
        })
      );

      if (cancelled) return;
      const updateMap = new Map(updates.map((u) => [u.id, u]));
      setLegs((prev) => prev.map((l) => updateMap.get(l.id) ?? l));
    })();

    return () => {
      cancelled = true;
    };
  }, [stops, calculateLegRoute]);

  const persistItinerary = async (
    nextStops: TripStop[],
    nextLegs: RouteLeg[]
  ) => {
    if (isDemoMode) return;
    setSaving(true);
    try {
      const nextVersion = await saveStopsAndLegsInSupabase(
        trip.id,
        trip.version ?? 1,
        nextStops,
        nextLegs
      );
      setTrip((prev) => ({ ...prev, version: nextVersion }));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save itinerary"
      );
      if (onReload) {
        await onReload();
      }
    } finally {
      setSaving(false);
    }
  };

  const syncAndRecalculate = async (
    nextStops: TripStop[],
    candidateLegs: RouteLeg[]
  ) => {
    setStops(nextStops);
    setLegs(candidateLegs);

    const stopMap = new Map(nextStops.map((s) => [s.id, s]));
    const updatedLegs = await Promise.all(
      candidateLegs.map(async (leg) => {
        if (leg.routeStatus !== "pending") return leg;
        const from = stopMap.get(leg.fromStopId);
        const to = stopMap.get(leg.toStopId);
        if (!from || !to) return leg;
        return calculateLegRoute(leg, from, to);
      })
    );

    setLegs(updatedLegs);
    await persistItinerary(nextStops, updatedLegs);
  };

  const handleAddStop = async () => {
    if (!pickedLocation) {
      toast.error("Please search and select a location first.");
      return;
    }

    if (stops.length >= MAX_ITINERARY_STOPS) {
      toast.error(`Maximum of ${MAX_ITINERARY_STOPS} stops reached.`);
      return;
    }

    const newStopId = crypto.randomUUID();
    const newStopBase: Omit<TripStop, "order"> = {
      id: newStopId,
      tripId: trip.id,
      name: pickedLocation.name,
      address: pickedLocation.address,
      latitude: pickedLocation.latitude,
      longitude: pickedLocation.longitude,
      notes: stopNotes.trim() || null,
    };

    const nextStops = insertStopAt(stops, newStopBase, insertAfterIdx);
    const nextLegs = reconcileRouteLegs(nextStops, legs, trip.id);

    setShowAddStop(false);
    setPickedLocation(null);
    setStopNotes("");
    setSelectedStopId(newStopId);

    await syncAndRecalculate(nextStops, nextLegs);
    toast.success(`Added ${newStopBase.name} to itinerary`);
  };

  const handleMoveStop = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;

    const nextStops = reorderStops(stops, index, target);
    const nextLegs = reconcileRouteLegs(nextStops, legs, trip.id);
    await syncAndRecalculate(nextStops, nextLegs);
    toast.success("Stop order updated");
  };

  const handleDeleteStop = async (stop: TripStop) => {
    if (!window.confirm(`Remove "${stop.name}" from this itinerary?`)) {
      return;
    }

    const nextStops = removeStopAndRebuild(stops, stop.id);
    const nextLegs = reconcileRouteLegs(nextStops, legs, trip.id);
    if (selectedStopId === stop.id) {
      setSelectedStopId(nextStops[0]?.id ?? null);
    }
    await syncAndRecalculate(nextStops, nextLegs);
    toast.success(`Removed ${stop.name}`);
  };

  const handleSaveEditStop = async () => {
    if (!editingStopId || !editName.trim()) {
      toast.error("Stop name cannot be empty.");
      return;
    }

    const duration = editDuration.trim()
      ? Number.parseInt(editDuration, 10)
      : null;

    const nextStops = stops.map((s) =>
      s.id === editingStopId
        ? {
            ...s,
            name: editName.trim(),
            notes: editNotes.trim() || null,
            arrivalAt: editArrival
              ? new Date(editArrival).toISOString()
              : null,
            departureAt: editDeparture
              ? new Date(editDeparture).toISOString()
              : null,
            durationMinutes:
              duration !== null && !Number.isNaN(duration) && duration >= 0
                ? duration
                : null,
          }
        : s
    );

    setStops(nextStops);
    setEditingStopId(null);
    await persistItinerary(nextStops, legs);
    toast.success("Stop updated");
  };

  const handleChangeTransportMode = async (
    legId: string,
    mode: TransportMode
  ) => {
    const targetLeg = legs.find((l) => l.id === legId);
    if (!targetLeg) return;

    const stopMap = new Map(stops.map((s) => [s.id, s]));
    const from = stopMap.get(targetLeg.fromStopId);
    const to = stopMap.get(targetLeg.toStopId);

    const updatedLegBase: RouteLeg = {
      ...targetLeg,
      transportMode: mode,
      routeStatus: isAutomatedRoutingMode(mode) ? "pending" : "manual",
      distanceMeters: null,
      durationSeconds: null,
      geometry: null,
    };

    setLegs((prev) =>
      prev.map((l) => (l.id === legId ? updatedLegBase : l))
    );

    let finalizedLeg = updatedLegBase;
    if (from && to) {
      finalizedLeg = await calculateLegRoute(updatedLegBase, from, to);
    }

    const finalLegs = legsRef.current.map((l) =>
      l.id === legId ? finalizedLeg : l
    );
    setLegs(finalLegs);
    await persistItinerary(stops, finalLegs);
  };

  const handleRetryLeg = async (leg: RouteLeg) => {
    const stopMap = new Map(stops.map((s) => [s.id, s]));
    const from = stopMap.get(leg.fromStopId);
    const to = stopMap.get(leg.toStopId);
    if (!from || !to) return;

    const result = await calculateLegRoute(leg, from, to);
    const finalLegs = legs.map((l) => (l.id === leg.id ? result : l));
    setLegs(finalLegs);
    await persistItinerary(stops, finalLegs);
  };

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/join/${trip.joinCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Invite link copied!", {
        description: `Code: ${trip.joinCode}`,
      });
    } catch {
      toast.info(`Share join code: ${trip.joinCode}`);
    }
  };

  const summary = useMemo(
    () => summarizeItinerary(stops, legs),
    [stops, legs]
  );

  const stopMap = useMemo(
    () => new Map(stops.map((s) => [s.id, s])),
    [stops]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <TripWorkspaceNav
        tripId={trip.id}
        tripName={trip.name}
        subtitle={`${trip.origin} → ${trip.destination} · ${trip.startDate} to ${trip.endDate}`}
        tripStatus={trip.status}
        activeTab="itinerary"
        isDemoMode={isDemoMode}
        connectionStatus={connectionStatus}
        actions={
          <>
            {saving && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </span>
            )}
            <Badge variant="outline" className="hidden gap-1 sm:inline-flex">
              <Users className="h-3.5 w-3.5 text-teal-600" />
              {initialMembers.length} members
            </Badge>
            <Button variant="outline" size="sm" onClick={handleCopyInvite}>
              <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {trip.joinCode}
            </Button>
            {onReload && !isDemoMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onReload()}
                aria-label="Refresh itinerary"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </>
        }
      />

      {/* Mobile View Switcher */}
      <div className="border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={mobileView === "itinerary" ? "default" : "outline"}
            size="sm"
            className={
              mobileView === "itinerary"
                ? "bg-teal-600 text-white hover:bg-teal-700"
                : ""
            }
            onClick={() => setMobileView("itinerary")}
          >
            <Route className="mr-1.5 h-4 w-4" />
            Itinerary ({stops.length})
          </Button>
          <Button
            variant={mobileView === "map" ? "default" : "outline"}
            size="sm"
            className={
              mobileView === "map"
                ? "bg-teal-600 text-white hover:bg-teal-700"
                : ""
            }
            onClick={() => setMobileView("map")}
          >
            <MapIcon className="mr-1.5 h-4 w-4" />
            Interactive Map
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
        {/* LEFT PANEL: Itinerary & Controls */}
        <section
          aria-label="Itinerary Planner"
          className={cn(
            "space-y-4 lg:col-span-6",
            mobileView === "map" ? "hidden lg:block" : "block"
          )}
        >
          {/* Summary Bar */}
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium uppercase text-slate-500">
                  Stops
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {summary.stopCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-slate-500">
                  Legs
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {summary.legCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-slate-500">
                  Calc. Distance
                </p>
                <p className="text-lg font-bold text-teal-700">
                  {summary.calculatedLegCount > 0
                    ? formatDistance(summary.totalCalculatedDistanceMeters)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase text-slate-500">
                  Est. Drive/Ride
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {summary.calculatedLegCount > 0
                    ? formatDuration(summary.totalCalculatedDurationSeconds)
                    : "—"}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Add Stop Trigger & Panel */}
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
              Ordered Route
            </h2>
            <Button
              size="sm"
              className="bg-teal-600 text-white hover:bg-teal-700"
              onClick={() => {
                setInsertAfterIdx(stops.length);
                setShowAddStop((prev) => !prev);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Add Stop
            </Button>
          </div>

          {showAddStop && (
            <Card className="border-teal-200 bg-white shadow-sm">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Add Stop to Itinerary
                  </h3>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => setShowAddStop(false)}
                  >
                    Cancel
                  </Button>
                </div>

                <LocationSearch onSelect={setPickedLocation} />

                {pickedLocation && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-2.5 text-xs">
                    <p className="font-semibold text-teal-900">
                      Selected: {pickedLocation.name}
                    </p>
                    <p className="truncate text-teal-800">
                      {pickedLocation.address}
                    </p>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="insert-position"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Insert Position
                    </label>
                    <select
                      id="insert-position"
                      value={insertAfterIdx}
                      onChange={(e) =>
                        setInsertAfterIdx(Number.parseInt(e.target.value, 10))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                    >
                      <option value={0}>At start (Stop #1)</option>
                      {stops.map((s, idx) => (
                        <option key={s.id} value={idx + 1}>
                          After #{idx + 1} {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="stop-notes"
                      className="mb-1 block text-xs font-medium text-slate-700"
                    >
                      Notes (optional)
                    </label>
                    <input
                      id="stop-notes"
                      type="text"
                      value={stopNotes}
                      onChange={(e) => setStopNotes(e.target.value)}
                      placeholder="Hotel, train timing, etc."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => void handleAddStop()}
                    className="bg-teal-600 text-white hover:bg-teal-700"
                  >
                    Save Stop
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Stops & Route Legs List */}
          {stops.length === 0 ? (
            <EmptyState
              title="No stops planned yet"
              description="Search and add your starting point, intermediate stops, and final destination."
              action={
                <Button
                  className="bg-teal-600 text-white hover:bg-teal-700"
                  onClick={() => setShowAddStop(true)}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Starting Stop
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {stops.map((stop, index) => {
                const outgoingLeg = legs.find((l) => l.fromStopId === stop.id);
                const nextStop = outgoingLeg
                  ? stopMap.get(outgoingLeg.toStopId)
                  : undefined;
                const isSelected = selectedStopId === stop.id;
                const isEditing = editingStopId === stop.id;

                return (
                  <div key={stop.id} className="space-y-2.5">
                    {/* Stop Card */}
                    <Card
                      onClick={() => setSelectedStopId(stop.id)}
                      className={cn(
                        "cursor-pointer border transition",
                        isSelected
                          ? "border-teal-500 bg-white ring-2 ring-teal-500/15"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      )}
                    >
                      <CardContent className="p-4">
                        {isEditing ? (
                          <div
                            className="space-y-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              aria-label="Edit stop name"
                              className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm font-medium"
                            />
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                type="number"
                                min={0}
                                value={editDuration}
                                onChange={(e) =>
                                  setEditDuration(e.target.value)
                                }
                                placeholder="Stay duration (mins)"
                                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                              />
                              <input
                                type="text"
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                placeholder="Stop notes"
                                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                              />
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <label className="mb-0.5 block text-[11px] text-slate-500">
                                  Planned Arrival
                                </label>
                                <input
                                  type="datetime-local"
                                  value={editArrival}
                                  onChange={(e) =>
                                    setEditArrival(e.target.value)
                                  }
                                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                                />
                              </div>
                              <div>
                                <label className="mb-0.5 block text-[11px] text-slate-500">
                                  Planned Departure
                                </label>
                                <input
                                  type="datetime-local"
                                  value={editDeparture}
                                  onChange={(e) =>
                                    setEditDeparture(e.target.value)
                                  }
                                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => setEditingStopId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="xs"
                                className="bg-teal-600 text-white hover:bg-teal-700"
                                onClick={() => void handleSaveEditStop()}
                              >
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
                                {index + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-semibold text-slate-900">
                                    {stop.name}
                                  </h3>
                                  {index === 0 && (
                                    <Badge
                                      variant="secondary"
                                      className="text-[10px]"
                                    >
                                      Origin
                                    </Badge>
                                  )}
                                  {index === stops.length - 1 &&
                                    stops.length > 1 && (
                                      <Badge
                                        variant="secondary"
                                        className="text-[10px]"
                                      >
                                        Destination
                                      </Badge>
                                    )}
                                </div>
                                {stop.address && (
                                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    <span className="truncate">
                                      {stop.address}
                                    </span>
                                  </p>
                                )}
                                {(stop.notes ||
                                  stop.durationMinutes != null ||
                                  stop.arrivalAt ||
                                  stop.departureAt) && (
                                  <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                    {stop.arrivalAt && (
                                      <span className="text-slate-500">
                                        Arr:{" "}
                                        {new Date(
                                          stop.arrivalAt
                                        ).toLocaleString()}
                                      </span>
                                    )}
                                    {stop.departureAt && (
                                      <span className="text-slate-500">
                                        Dep:{" "}
                                        {new Date(
                                          stop.departureAt
                                        ).toLocaleString()}
                                      </span>
                                    )}
                                    {stop.durationMinutes != null && (
                                      <span className="inline-flex items-center gap-1 text-teal-700">
                                        <Clock className="h-3 w-3" />
                                        {stop.durationMinutes} min stay
                                      </span>
                                    )}
                                    {stop.notes && <span>{stop.notes}</span>}
                                  </p>
                                )}

                                {/* Collapsible Places & Local Food Guide (Section 9 Step 8 Extra) */}
                                <div
                                  className="mt-2"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    aria-expanded={expandedSuggestionId === stop.id}
                                    onClick={() =>
                                      setExpandedSuggestionId((prev) =>
                                        prev === stop.id ? null : stop.id
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 text-[11px] font-medium text-teal-800 transition hover:bg-teal-100"
                                  >
                                    <Compass className="h-3 w-3" aria-hidden="true" />
                                    {expandedSuggestionId === stop.id
                                      ? "Hide Places & Food"
                                      : "Places & Local Food"}
                                  </button>

                                  {expandedSuggestionId === stop.id && (() => {
                                    const guide = getStopSuggestions(
                                      stop.name,
                                      stop.address
                                    );
                                    return (
                                      <div className="mt-2 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/90 p-2.5 text-xs text-slate-700">
                                        <p className="flex flex-wrap items-center gap-1.5">
                                          <strong className="inline-flex items-center gap-1 text-slate-900">
                                            <MapPin className="h-3 w-3 text-teal-600" aria-hidden="true" />
                                            Places:
                                          </strong>
                                          <span>{guide.placesToVisit.join(" · ")}</span>
                                        </p>
                                        <p className="flex flex-wrap items-center gap-1.5">
                                          <strong className="inline-flex items-center gap-1 text-slate-900">
                                            <Utensils className="h-3 w-3 text-amber-600" aria-hidden="true" />
                                            Local Food:
                                          </strong>
                                          <span>{guide.localFood.join(" · ")}</span>
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                          Tip: {guide.travelTip}
                                        </p>
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>

                            <div
                              className="flex shrink-0 items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                disabled={index === 0}
                                onClick={() => void handleMoveStop(index, -1)}
                                aria-label={`Move ${stop.name} up`}
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                disabled={index === stops.length - 1}
                                onClick={() => void handleMoveStop(index, 1)}
                                aria-label={`Move ${stop.name} down`}
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                onClick={() => {
                                  setEditingStopId(stop.id);
                                  setEditName(stop.name);
                                  setEditNotes(stop.notes ?? "");
                                  setEditDuration(
                                    stop.durationMinutes != null
                                      ? String(stop.durationMinutes)
                                      : ""
                                  );
                                  setEditArrival(
                                    stop.arrivalAt
                                      ? stop.arrivalAt.slice(0, 16)
                                      : ""
                                  );
                                  setEditDeparture(
                                    stop.departureAt
                                      ? stop.departureAt.slice(0, 16)
                                      : ""
                                  );
                                }}
                                aria-label={`Edit ${stop.name}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                onClick={() => void handleDeleteStop(stop)}
                                aria-label={`Delete ${stop.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Route Leg Card */}
                    {outgoingLeg && nextStop && (
                      <div className="ml-3.5 border-l-2 border-dashed border-slate-300 pl-4">
                        <Card className="border-slate-200/90 bg-slate-50/80 shadow-none">
                          <CardContent className="space-y-2.5 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-slate-700">
                                {stop.name} &rarr; {nextStop.name}
                              </span>
                              {calculatingLegIds.has(outgoingLeg.id) ? (
                                <span className="inline-flex items-center gap-1 text-teal-600">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Calculating route...
                                </span>
                              ) : outgoingLeg.routeStatus === "calculated" ? (
                                <span className="font-medium text-teal-700">
                                  {formatDistance(outgoingLeg.distanceMeters)}{" "}
                                  &middot;{" "}
                                  {formatDuration(outgoingLeg.durationSeconds)}{" "}
                                  (est.)
                                </span>
                              ) : outgoingLeg.routeStatus === "error" ||
                                outgoingLeg.routeStatus === "unavailable" ? (
                                <button
                                  type="button"
                                  onClick={() => void handleRetryLeg(outgoingLeg)}
                                  className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  Route unavailable &middot; Retry
                                </button>
                              ) : null}
                            </div>

                            <TransportModeSelector
                              value={outgoingLeg.transportMode}
                              onChange={(mode) =>
                                void handleChangeTransportMode(
                                  outgoingLeg.id,
                                  mode
                                )
                              }
                              disabled={calculatingLegIds.has(outgoingLeg.id)}
                            />
                          </CardContent>
                        </Card>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT PANEL: Interactive Leaflet Map */}
        <section
          aria-label="Interactive Route Map"
          className={cn(
            "lg:col-span-6",
            mobileView === "itinerary" ? "hidden lg:block" : "block"
          )}
        >
          <div className="sticky top-24 h-[460px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:h-[calc(100vh-8rem)]">
            <TripMap
              stops={stops}
              legs={legs}
              selectedStopId={selectedStopId}
              onSelectStop={setSelectedStopId}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
