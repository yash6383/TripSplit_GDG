"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { RouteLeg, Trip, TripMember, TripStop } from "@/types";
import {
  DEMO_LEGS,
  DEMO_MEMBERS,
  DEMO_STOPS,
  DEMO_TRIP,
} from "@/lib/mock/demo-itinerary";
import { fetchTripWorkspace } from "@/lib/itinerary/trip-service";
import { ItineraryWorkspace } from "@/components/itinerary/ItineraryWorkspace";
import { DashboardSkeleton } from "@/components/common/loading-skeleton";
import { ErrorDisplay } from "@/components/common/error-display";
import { buttonVariants } from "@/components/ui/button";

function TripItineraryContent() {
  const params = useParams<{ tripId: string }>();
  const tripId = params?.tripId ?? "";
  const isDemo = tripId === "demo";

  const [trip, setTrip] = useState<Trip | null>(isDemo ? DEMO_TRIP : null);
  const [members, setMembers] = useState<TripMember[]>(
    isDemo ? DEMO_MEMBERS : []
  );
  const [stops, setStops] = useState<TripStop[]>(isDemo ? DEMO_STOPS : []);
  const [legs, setLegs] = useState<RouteLeg[]>(isDemo ? DEMO_LEGS : []);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (isDemo || !tripId) return;
    try {
      const data = await fetchTripWorkspace(tripId);
      setTrip(data.trip);
      setMembers(data.members);
      setStops(data.stops);
      setLegs(data.legs);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load trip itinerary."
      );
    } finally {
      setLoading(false);
    }
  }, [isDemo, tripId]);

  useEffect(() => {
    if (isDemo || !tripId) return;
    let active = true;
    fetchTripWorkspace(tripId)
      .then((data) => {
        if (!active) return;
        setTrip(data.trip);
        setMembers(data.members);
        setStops(data.stops);
        setLegs(data.legs);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load trip itinerary."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isDemo, tripId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        <DashboardSkeleton />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <ErrorDisplay
          title="Unable to load itinerary"
          message={error || "Trip not found or you do not have access."}
        />
        <div className="flex gap-3">
          <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
            Back to Dashboard
          </Link>
          <Link
            href="/trips/demo/itinerary"
            className={buttonVariants()}
          >
            Open Interactive Demo Itinerary
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ItineraryWorkspace
      key={`${trip.id}-${trip.version ?? 1}`}
      initialTrip={trip}
      initialMembers={members}
      initialStops={stops}
      initialLegs={legs}
      isDemoMode={isDemo}
      onReload={loadWorkspace}
    />
  );
}

export default function TripItineraryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <TripItineraryContent />
    </Suspense>
  );
}
