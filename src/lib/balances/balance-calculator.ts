import type { ExpenseWithSplits, TripMember } from "@/types";
import type {
  BalanceCalculationInput,
  BalanceStatus,
  MemberExpenseBreakdownItem,
  MemberFinancialPosition,
  TripBalanceReport,
} from "@/lib/balances/balance-types";
import { validateExpensesForBalance } from "@/lib/balances/balance-validation";

export function getBalanceStatus(netBalanceMinor: number): BalanceStatus {
  if (netBalanceMinor > 0) return "OWED";
  if (netBalanceMinor < 0) return "OWES";
  return "SETTLED";
}

function filterByAsOfDate(
  expenses: ExpenseWithSplits[],
  asOfDate?: string | null
): ExpenseWithSplits[] {
  if (!asOfDate) return expenses;
  const cutoffMs = new Date(asOfDate).getTime();
  if (Number.isNaN(cutoffMs)) return expenses;

  return expenses.filter((exp) => {
    const expMs = new Date(exp.expenseDate).getTime();
    return !Number.isNaN(expMs) && expMs <= cutoffMs;
  });
}

/**
 * Authoritative deterministic balance calculation using integer minor units only.
 * - Uses saved expense_splits as the sole source of consumption.
 * - Never re-divides expenses or double-counts the payer's own share.
 */
export function calculateTripBalances(
  input: BalanceCalculationInput
): TripBalanceReport {
  const { tripId, members, expenses, asOfDate = null } = input;
  const { validExpenses, integrityWarnings } = validateExpensesForBalance(
    tripId,
    members,
    expenses
  );

  const scopedExpenses = filterByAsOfDate(validExpenses, asOfDate);

  const paidByMember = new Map<string, number>();
  const consumedByMember = new Map<string, number>();

  for (const m of members) {
    paidByMember.set(m.id, 0);
    consumedByMember.set(m.id, 0);
  }

  let totalExpensesMinor = 0;

  for (const exp of scopedExpenses) {
    totalExpensesMinor += exp.amountMinor;
    paidByMember.set(
      exp.paidByMemberId,
      (paidByMember.get(exp.paidByMemberId) ?? 0) + exp.amountMinor
    );

    for (const split of exp.splits) {
      consumedByMember.set(
        split.memberId,
        (consumedByMember.get(split.memberId) ?? 0) + split.shareMinor
      );
    }
  }

  let totalPaidMinor = 0;
  let totalConsumedMinor = 0;
  let globalNetSumMinor = 0;
  let owedCount = 0;
  let owesCount = 0;
  let settledCount = 0;

  const memberBalances: MemberFinancialPosition[] = members.map((member) => {
    const paid = paidByMember.get(member.id) ?? 0;
    const consumed = consumedByMember.get(member.id) ?? 0;
    const net = paid - consumed;
    const balanceStatus = getBalanceStatus(net);

    totalPaidMinor += paid;
    totalConsumedMinor += consumed;
    globalNetSumMinor += net;

    if (balanceStatus === "OWED") owedCount += 1;
    else if (balanceStatus === "OWES") owesCount += 1;
    else settledCount += 1;

    return {
      memberId: member.id,
      userId: member.userId ?? null,
      displayName: member.displayName,
      memberStatus: member.status,
      totalPaidMinor: paid,
      totalConsumedMinor: consumed,
      netBalanceMinor: net,
      balanceStatus,
    };
  });

  return {
    tripId,
    asOfDate,
    totalExpensesMinor,
    totalPaidMinor,
    totalConsumedMinor,
    globalNetSumMinor,
    owedCount,
    owesCount,
    settledCount,
    memberBalances,
    integrityWarnings,
  };
}

export function getMemberExpenseBreakdown(
  memberId: string,
  tripId: string,
  members: TripMember[],
  expenses: ExpenseWithSplits[],
  asOfDate?: string | null
): {
  items: MemberExpenseBreakdownItem[];
  totalPaidMinor: number;
  totalConsumedMinor: number;
  netBalanceMinor: number;
} {
  const { validExpenses } = validateExpensesForBalance(
    tripId,
    members,
    expenses
  );
  const scopedExpenses = filterByAsOfDate(validExpenses, asOfDate);
  const memberNameMap = new Map(members.map((m) => [m.id, m.displayName]));

  const items: MemberExpenseBreakdownItem[] = [];
  let totalPaidMinor = 0;
  let totalConsumedMinor = 0;

  for (const exp of scopedExpenses) {
    const paidMinor = exp.paidByMemberId === memberId ? exp.amountMinor : 0;
    const split = exp.splits.find((s) => s.memberId === memberId);
    const consumedMinor = split ? split.shareMinor : 0;

    if (paidMinor === 0 && consumedMinor === 0) continue;

    totalPaidMinor += paidMinor;
    totalConsumedMinor += consumedMinor;

    items.push({
      expenseId: exp.id,
      title: exp.title,
      category: exp.category,
      expenseDate: exp.expenseDate,
      expenseTotalMinor: exp.amountMinor,
      paidByMemberId: exp.paidByMemberId,
      paidByName: memberNameMap.get(exp.paidByMemberId) ?? "Member",
      memberPaidMinor: paidMinor,
      memberConsumedMinor: consumedMinor,
      netImpactMinor: paidMinor - consumedMinor,
    });
  }

  return {
    items,
    totalPaidMinor,
    totalConsumedMinor,
    netBalanceMinor: totalPaidMinor - totalConsumedMinor,
  };
}
