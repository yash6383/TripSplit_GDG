"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { ExpenseWithSplits, Trip, TripMember } from "@/types";
import { fetchLiveBalanceWorkspace } from "@/lib/balances/balance-service";
import {
  DEMO_EXPENSES,
  DEMO_MEMBERS,
  DEMO_TRIP,
} from "@/lib/mock/demo-itinerary";
import { BalancesWorkspace } from "@/components/balances/BalancesWorkspace";
import { DashboardSkeleton } from "@/components/common/loading-skeleton";
import { ErrorDisplay } from "@/components/common/error-display";
import { buttonVariants } from "@/components/ui/button";

function TripBalancesContent() {
  const params = useParams<{ tripId: string }>();
  const tripId = params?.tripId ?? "";
  const isDemo = tripId === "demo";

  const [trip, setTrip] = useState<Trip | null>(isDemo ? DEMO_TRIP : null);
  const [members, setMembers] = useState<TripMember[]>(
    isDemo ? DEMO_MEMBERS : []
  );
  const [expenses, setExpenses] = useState<ExpenseWithSplits[]>(
    isDemo ? DEMO_EXPENSES : []
  );
  const [lastUpdatedIso, setLastUpdatedIso] = useState<string>(
    isDemo ? "2026-12-13T12:00:00Z" : ""
  );
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);

  const loadBalances = useCallback(async () => {
    if (!tripId || isDemo) return;
    const data = await fetchLiveBalanceWorkspace(tripId);
    setTrip(data.trip);
    setMembers(data.members);
    setExpenses(data.expenses);
    setLastUpdatedIso(data.lastUpdatedIso);
    setError(null);
  }, [tripId, isDemo]);

  useEffect(() => {
    if (!tripId || isDemo) return;
    let active = true;
    fetchLiveBalanceWorkspace(tripId)
      .then((data) => {
        if (!active) return;
        setTrip(data.trip);
        setMembers(data.members);
        setExpenses(data.expenses);
        setLastUpdatedIso(data.lastUpdatedIso);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load live balances."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tripId, isDemo]);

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
          title="Unable to load live balances"
          message={
            error || "Trip not found, or you must sign in as a trip member."
          }
        />
        <div className="flex gap-3">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to Dashboard
          </Link>
          <Link href="/login" className={buttonVariants()}>
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <BalancesWorkspace
      trip={trip}
      members={members}
      expenses={expenses}
      lastUpdatedIso={lastUpdatedIso}
      isDemoMode={isDemo}
      onReload={loadBalances}
    />
  );
}

export default function TripBalancesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <TripBalancesContent />
    </Suspense>
  );
}
