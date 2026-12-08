"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Compass,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Route,
  Settings,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Trip } from "@/types";
import {
  createTripInSupabase,
  fetchUserTrips,
} from "@/lib/itinerary/trip-service";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/constants/trip";
import { PREVIEW_TRIPS } from "@/lib/mock/trips";
import { BrandLogo } from "@/components/layout/brand-logo";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, active: true },
  {
    label: "Demo Itinerary",
    href: "/trips/demo/itinerary",
    icon: Route,
    active: false,
  },
  { label: "Landing Page", href: "/", icon: Compass, active: false },
];

export function DashboardShell({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showEmptyPreview, setShowEmptyPreview] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [realTrips, setRealTrips] = useState<Trip[]>([]);
  const [creating, setCreating] = useState(false);

  // Create Trip form fields
  const [tripName, setTripName] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("2026-12-10");
  const [endDate, setEndDate] = useState("2026-12-15");
  const [currency, setCurrency] = useState("INR");

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = createClient();
    if (!supabase) return;

    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserEmail(user.email ?? null);
        try {
          const trips = await fetchUserTrips();
          setRealTrips(trips);
        } catch {
          // Keep empty if not yet migrated
        }
      }
    })();
  }, [supabaseConfigured]);

  const handleCreateTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseConfigured) {
      toast.error("Supabase is not configured yet.", {
        description:
          "Add NEXT_PUBLIC_SUPABASE_URL & ANON_KEY in .env.local, or use the Interactive Demo Itinerary.",
      });
      return;
    }

    setCreating(true);
    try {
      const created = await createTripInSupabase({
        name: tripName.trim(),
        origin: origin.trim(),
        destination: destination.trim(),
        startDate,
        endDate,
        currency,
      });
      toast.success(`Trip "${created.name}" created!`);
      router.push(`/trips/${created.id}/itinerary`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create trip."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserEmail(null);
    setRealTrips([]);
    toast.success("Signed out");
    router.refresh();
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCodeInput.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/join/${encodeURIComponent(cleaned)}`);
  };

  const visiblePreviewTrips = showEmptyPreview ? [] : PREVIEW_TRIPS;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Dashboard Sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  item.active
                    ? "bg-teal-50 text-teal-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          {userEmail ? (
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-medium text-slate-700">
                {userEmail}
              </p>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" />
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "outline", size: "xs" }), "flex-1")}
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className={cn(buttonVariants({ size: "xs" }), "flex-1 bg-teal-600 text-white hover:bg-teal-700")}
              >
                Sign up
              </Link>
            </div>
          )}
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <div className="flex items-center justify-between font-medium text-slate-800">
              <span className="flex items-center gap-1.5">
                <Settings className="h-3.5 w-3.5 text-teal-600" />
                Supabase Status
              </span>
              <Badge
                variant={supabaseConfigured ? "default" : "secondary"}
                className={
                  supabaseConfigured
                    ? "bg-teal-600 text-white"
                    : "bg-amber-100 text-amber-800"
                }
              >
                {supabaseConfigured ? "Env Set" : "Pending Keys"}
              </Badge>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-500">
              {supabaseConfigured
                ? "Supabase connected for trips & live itinerary sync."
                : "Demo itinerary works now; add Supabase keys for cloud sync."}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Trip Dashboard
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Phase 2 &middot; Multi-stop route planner &amp; travel modes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/trips/demo/itinerary"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Demo Itinerary
            </Link>
            <Button
              size="sm"
              className="bg-teal-600 text-white hover:bg-teal-700"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Create Trip
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
          {/* Phase 2 Interactive Demo Banner */}
          <Card className="border-teal-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/60 shadow-xs">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div>
                <Badge className="mb-2 bg-teal-600 text-white">
                  Phase 2 Ready
                </Badge>
                <h2 className="text-base font-bold text-slate-900">
                  Interactive Multi-Stop Route Planner (Delhi &rarr; Mumbai)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Test Nominatim location search, OSRM car/bike/walk routing,
                  manual bus/train/flight legs, stop reordering, and the Leaflet
                  map.
                </p>
              </div>
              <Link
                href="/trips/demo/itinerary"
                className={cn(
                  buttonVariants(),
                  "shrink-0 bg-teal-600 text-white hover:bg-teal-700"
                )}
              >
                Open Demo Planner
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Link>
            </CardContent>
          </Card>

          {/* Create Trip Form & Join by Code */}
          {showCreateForm && (
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Create a New Trip</CardTitle>
                <CardDescription>
                  Requires Supabase configuration and sign-in to persist to
                  PostgreSQL.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleCreateTripSubmit}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <input
                    required
                    value={tripName}
                    onChange={(e) => setTripName(e.target.value)}
                    placeholder="Trip Name (e.g. Rajasthan Loop)"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-sm sm:col-span-2"
                  />
                  <input
                    required
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="Origin (e.g. Delhi)"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                  <input
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Destination (e.g. Mumbai)"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setShowCreateForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={creating}
                      className="bg-teal-600 text-white hover:bg-teal-700"
                    >
                      {creating && (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      )}
                      Create Trip
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Join Trip by Code */}
          <form
            onSubmit={handleJoinSubmit}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3"
          >
            <span className="text-xs font-semibold text-slate-700">
              Have an invite code?
            </span>
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              placeholder="e.g. TRIP-AB12CD"
              className="h-8 flex-1 rounded-md border border-slate-200 px-2.5 text-sm sm:max-w-xs"
            />
            <Button type="submit" size="sm" variant="outline">
              Join Trip
            </Button>
          </form>

          {/* Real Trips if signed in */}
          {realTrips.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Your Trips
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {realTrips.map((trip) => (
                  <Card
                    key={trip.id}
                    className="border-slate-200 bg-white shadow-xs"
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-base">
                            {trip.name}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            {trip.origin} &rarr; {trip.destination}
                          </CardDescription>
                        </div>
                        <Badge variant="outline" className="font-mono text-xs">
                          {trip.joinCode}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between pt-2">
                      <span className="text-xs text-slate-500">
                        {trip.startDate} to {trip.endDate}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/trips/${trip.id}/itinerary`}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          Itinerary
                        </Link>
                        <Link
                          href={`/trips/${trip.id}/expenses`}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          Expenses
                        </Link>
                        <Link
                          href={`/trips/${trip.id}/balances`}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          Balances
                        </Link>
                        <Link
                          href={`/trips/${trip.id}/settlement`}
                          className={buttonVariants({ size: "sm" })}
                        >
                          Settlement
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}

          <Separator />

          {/* Phase 1 UI Preview Trips */}
          <section aria-label="Preview Trips" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-slate-900">
                  Sample Trips
                </h2>
                <Badge variant="secondary" className="text-xs font-normal">
                  UI Preview
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setShowEmptyPreview((prev) => !prev)}
              >
                {showEmptyPreview ? "Show Preview" : "Preview Empty State"}
              </Button>
            </div>

            {visiblePreviewTrips.length === 0 ? (
              <EmptyState
                title="No trips yet"
                description="Create your first multi-stop group trip or open the interactive demo itinerary."
                action={
                  <Link
                    href="/trips/demo/itinerary"
                    className={cn(
                      buttonVariants(),
                      "bg-teal-600 text-white hover:bg-teal-700"
                    )}
                  >
                    Open Interactive Demo
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visiblePreviewTrips.map((trip) => (
                  <Card
                    key={trip.id}
                    className="border-slate-200 bg-white shadow-xs"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <CardTitle className="text-base font-semibold text-slate-900">
                            {trip.name}
                          </CardTitle>
                          <CardDescription className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                            <MapPin
                              className="h-3.5 w-3.5 text-teal-600"
                              aria-hidden="true"
                            />
                            {trip.origin} &rarr; {trip.destination} &middot;{" "}
                            {trip.stopCount} stops
                          </CardDescription>
                        </div>
                        <Badge
                          className={
                            trip.status === "active"
                              ? "bg-teal-50 text-teal-700 hover:bg-teal-50"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-100"
                          }
                        >
                          {trip.status === "active" ? "Active" : "Closed"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {trip.startDate} to {trip.endDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {trip.memberCount} members
                        </span>
                      </div>
                      <Separator />
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(trip.totalSpentMinor, trip.currency)}
                        </p>
                        <Link
                          href="/trips/demo/itinerary"
                          className={buttonVariants({
                            variant: "outline",
                            size: "xs",
                          })}
                        >
                          View Demo Route
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
