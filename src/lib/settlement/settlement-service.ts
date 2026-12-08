import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import { generateSettlementPlan } from "@/lib/settlement/settlement-engine";
import { validateSettlementPlan } from "@/lib/settlement/settlement-validation";
import type {
  ExpenseWithSplits,
  PersistedSettlementPlan,
  PersistedSettlementTransaction,
  SettlementTransactionStatus,
  Trip,
  TripMember,
} from "@/types";

export async function fetchActiveSettlementPlan(
  tripId: string
): Promise<PersistedSettlementPlan | null> {
  const supabase = createBrowserSupabase();
  if (!supabase) return null;

  const { data: planRows, error: planError } = await supabase
    .from("settlement_plans")
    .select(
      `
      *,
      settlement_transactions (*)
    `
    )
    .eq("trip_id", tripId)
    .eq("status", "active")
    .order("generated_at", { ascending: false })
    .limit(1);

  if (planError) {
    throw new Error(planError.message);
  }

  if (!planRows || planRows.length === 0) {
    return null;
  }

  const row = planRows[0] as Record<string, unknown>;
  const rawTx = Array.isArray(row.settlement_transactions)
    ? (row.settlement_transactions as Record<string, unknown>[])
    : [];

  const transactions: PersistedSettlementTransaction[] = rawTx.map((tx) => ({
    id: String(tx.id),
    settlementPlanId: String(tx.settlement_plan_id),
    tripId: String(tx.trip_id),
    payerMemberId: String(tx.payer_member_id),
    receiverMemberId: String(tx.receiver_member_id),
    amountMinor: Number(tx.amount_minor),
    status: tx.status as SettlementTransactionStatus,
    createdAt: String(tx.created_at),
    updatedAt: String(tx.updated_at),
    confirmedAt: tx.confirmed_at ? String(tx.confirmed_at) : null,
  }));

  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    algorithmName: String(row.algorithm_name),
    algorithmVersion: String(row.algorithm_version),
    isOptimal: Boolean(row.is_optimal),
    transactionCount: Number(row.transaction_count),
    totalAmountMinor: Number(row.total_amount_minor),
    status: (row.status as "active" | "superseded") ?? "active",
    generatedAt: String(row.generated_at),
    generatedBy: row.generated_by ? String(row.generated_by) : null,
    transactions,
  };
}

export async function closeTripAndGenerateSettlement(
  trip: Trip,
  members: TripMember[],
  expenses: ExpenseWithSplits[]
): Promise<string> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const balanceReport = calculateTripBalances({
    tripId: trip.id,
    members,
    expenses,
  });

  if (balanceReport.integrityWarnings.length > 0) {
    throw new Error(
      `Cannot close trip: ${balanceReport.integrityWarnings[0]}`
    );
  }

  if (balanceReport.globalNetSumMinor !== 0) {
    throw new Error(
      `Cannot close trip: net balances sum to ${balanceReport.globalNetSumMinor} instead of 0.`
    );
  }

  const plan = generateSettlementPlan(balanceReport.memberBalances);
  const validation = validateSettlementPlan(
    balanceReport.memberBalances,
    plan.transfers
  );
  if (!validation.valid) {
    throw new Error(
      `Settlement validation failed: ${validation.errors.join("; ")}`
    );
  }

  const rpcTransactions = plan.transfers.map((t) => ({
    payer_member_id: t.fromMemberId,
    receiver_member_id: t.toMemberId,
    amount_minor: t.amountMinor,
  }));

  const { data, error } = await supabase.rpc(
    "close_trip_and_save_settlement",
    {
      p_trip_id: trip.id,
      p_algorithm_name: plan.algorithmName,
      p_algorithm_version: plan.algorithmVersion,
      p_is_optimal: plan.isOptimal,
      p_transactions: rpcTransactions,
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return String(data);
}

export async function reopenTripInSupabase(tripId: string): Promise<void> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase.rpc("reopen_trip", {
    p_trip_id: tripId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateSettlementStatusInSupabase(
  transactionId: string,
  newStatus: "PAID" | "CONFIRMED" | "DISPUTED",
  note?: string
): Promise<void> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase.rpc(
    "update_settlement_transaction_status",
    {
      p_transaction_id: transactionId,
      p_new_status: newStatus,
      p_note: note ?? null,
    }
  );

  if (error) {
    throw new Error(error.message);
  }
}
