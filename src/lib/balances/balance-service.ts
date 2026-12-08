import { fetchTripWorkspace } from "@/lib/itinerary/trip-service";
import { fetchTripExpenses } from "@/lib/expenses/expense-service";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import type { TripBalanceReport } from "@/lib/balances/balance-types";
import type { ExpenseWithSplits, Trip, TripMember } from "@/types";

export interface LiveBalanceWorkspaceData {
  trip: Trip;
  members: TripMember[];
  expenses: ExpenseWithSplits[];
  report: TripBalanceReport;
  lastUpdatedIso: string;
}

export async function fetchLiveBalanceWorkspace(
  tripId: string,
  asOfDate?: string | null
): Promise<LiveBalanceWorkspaceData> {
  const [workspace, expenses] = await Promise.all([
    fetchTripWorkspace(tripId),
    fetchTripExpenses(tripId),
  ]);

  const report = calculateTripBalances({
    tripId: workspace.trip.id,
    members: workspace.members,
    expenses,
    asOfDate: asOfDate ?? null,
  });

  return {
    trip: workspace.trip,
    members: workspace.members,
    expenses,
    report,
    lastUpdatedIso: new Date().toISOString(),
  };
}
