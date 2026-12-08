"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { ExpenseWithSplits, Trip, TripMember } from "@/types";
import { fetchTripWorkspace } from "@/lib/itinerary/trip-service";
import {
  DEMO_EXPENSES,
  DEMO_MEMBERS,
  DEMO_TRIP,
} from "@/lib/mock/demo-itinerary";
import {
  fetchTripExpenses,
  getCurrentAuthUserId,
} from "@/lib/expenses/expense-service";
import { ExpenseWorkspace } from "@/components/expenses/ExpenseWorkspace";
import { DashboardSkeleton } from "@/components/common/loading-skeleton";
import { ErrorDisplay } from "@/components/common/error-display";
import { buttonVariants } from "@/components/ui/button";

function TripExpensesContent() {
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
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!tripId || isDemo) return;
    const [workspace, expenseList, uid] = await Promise.all([
      fetchTripWorkspace(tripId),
      fetchTripExpenses(tripId),
      getCurrentAuthUserId(),
    ]);
    setTrip(workspace.trip);
    setMembers(workspace.members);
    setExpenses(expenseList);
    setCurrentUserId(uid);
    setError(null);
  }, [tripId, isDemo]);

  useEffect(() => {
    if (!tripId || isDemo) return;
    let active = true;
    Promise.all([
      fetchTripWorkspace(tripId),
      fetchTripExpenses(tripId),
      getCurrentAuthUserId(),
    ])
      .then(([workspace, expenseList, uid]) => {
        if (!active) return;
        setTrip(workspace.trip);
        setMembers(workspace.members);
        setExpenses(expenseList);
        setCurrentUserId(uid);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load trip expenses."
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
          title="Unable to load expenses"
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
    <ExpenseWorkspace
      trip={trip}
      members={members}
      expenses={expenses}
      currentUserId={currentUserId}
      isDemoMode={isDemo}
      onReload={loadAll}
    />
  );
}

export default function TripExpensesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 p-6">
          <DashboardSkeleton />
        </div>
      }
    >
      <TripExpensesContent />
    </Suspense>
  );
}
