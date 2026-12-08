import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import type {
  ExpenseCategory,
  ExpenseSplit,
  ExpenseType,
  ExpenseWithSplits,
  MemberRole,
  MemberStatus,
  SplitType,
} from "@/types";

export interface SaveExpensePayload {
  tripId: string;
  title: string;
  description?: string | null;
  amountMinor: number;
  category: ExpenseCategory;
  expenseDate: string;
  paidByMemberId: string;
  splitType: SplitType;
  expenseType: ExpenseType;
  splits: {
    memberId: string;
    shareMinor: number;
    isExplicitOverride: boolean;
  }[];
}

export async function getCurrentAuthUserId(): Promise<string | null> {
  const supabase = createBrowserSupabase();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function fetchTripExpenses(
  tripId: string
): Promise<ExpenseWithSplits[]> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data: expenseRows, error: expenseError } = await supabase
    .from("expenses")
    .select(
      `
      *,
      expense_splits (*)
    `
    )
    .eq("trip_id", tripId)
    .order("expense_date", { ascending: false });

  if (expenseError) {
    throw new Error(expenseError.message);
  }

  return (expenseRows ?? []).map((row) => mapDbExpenseWithSplits(row));
}

export async function createExpenseWithSplits(
  payload: SaveExpensePayload
): Promise<string> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const rpcSplits = payload.splits.map((s) => ({
    member_id: s.memberId,
    share_minor: s.shareMinor,
    is_explicit_override: s.isExplicitOverride,
  }));

  const { data, error } = await supabase.rpc("create_expense_with_splits", {
    p_trip_id: payload.tripId,
    p_title: payload.title,
    p_description: payload.description ?? null,
    p_amount_minor: payload.amountMinor,
    p_category: payload.category,
    p_expense_date: payload.expenseDate,
    p_paid_by_member_id: payload.paidByMemberId,
    p_split_type: payload.splitType,
    p_expense_type: payload.expenseType,
    p_splits: rpcSplits,
  });

  if (error) {
    throw new Error(error.message);
  }

  return String(data);
}

export async function updateExpenseWithSplits(
  expenseId: string,
  expectedVersion: number,
  payload: Omit<SaveExpensePayload, "tripId">
): Promise<number> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const rpcSplits = payload.splits.map((s) => ({
    member_id: s.memberId,
    share_minor: s.shareMinor,
    is_explicit_override: s.isExplicitOverride,
  }));

  const { data, error } = await supabase.rpc("update_expense_with_splits", {
    p_expense_id: expenseId,
    p_expected_version: expectedVersion,
    p_title: payload.title,
    p_description: payload.description ?? null,
    p_amount_minor: payload.amountMinor,
    p_category: payload.category,
    p_expense_date: payload.expenseDate,
    p_paid_by_member_id: payload.paidByMemberId,
    p_split_type: payload.splitType,
    p_expense_type: payload.expenseType,
    p_splits: rpcSplits,
  });

  if (error) {
    throw new Error(error.message);
  }

  return Number(data);
}

export async function deleteExpenseInSupabase(expenseId: string): Promise<void> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateTripMemberLifecycle(params: {
  tripId: string;
  memberId: string;
  status?: MemberStatus;
  leftAt?: string | null;
  role?: MemberRole;
}): Promise<void> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const patch: Record<string, unknown> = {};
  if (params.status !== undefined) patch.status = params.status;
  if (params.leftAt !== undefined) patch.left_at = params.leftAt;
  if (params.role !== undefined) patch.role = params.role;

  const { error } = await supabase
    .from("trip_members")
    .update(patch)
    .eq("id", params.memberId)
    .eq("trip_id", params.tripId);

  if (error) {
    throw new Error(error.message);
  }
}

function mapDbExpenseWithSplits(
  row: Record<string, unknown>
): ExpenseWithSplits {
  const rawSplits = Array.isArray(row.expense_splits)
    ? (row.expense_splits as Record<string, unknown>[])
    : [];

  const splits: ExpenseSplit[] = rawSplits.map((s) => ({
    id: String(s.id),
    expenseId: String(s.expense_id),
    memberId: String(s.member_id),
    shareMinor: Number(s.share_minor),
    isExplicitOverride: Boolean(s.is_explicit_override),
    createdAt: s.created_at ? String(s.created_at) : undefined,
  }));

  const expenseType =
    (row.expense_type as ExpenseType | undefined) ?? "regular";

  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    title: String(row.title),
    description: row.description ? String(row.description) : null,
    amountMinor: Number(row.amount_minor),
    category: row.category as ExpenseCategory,
    expenseDate: String(row.expense_date),
    paidByMemberId: String(row.paid_by_member_id),
    splitType: row.split_type as SplitType,
    expenseType,
    isFixedCost: expenseType === "fixed",
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    version: typeof row.version === "number" ? row.version : 1,
    splits,
  };
}
