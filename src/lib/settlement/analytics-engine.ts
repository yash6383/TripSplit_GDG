import { EXPENSE_CATEGORIES } from "@/lib/constants/trip";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import type { TripBalanceReport } from "@/lib/balances/balance-types";
import { validateExpensesForBalance } from "@/lib/balances/balance-validation";
import type {
  ExpenseCategory,
  ExpenseWithSplits,
  Trip,
  TripMember,
} from "@/types";

export interface PerPersonAnalysisItem {
  memberId: string;
  displayName: string;
  totalPaidMinor: number;
  totalConsumedMinor: number;
  netBalanceMinor: number;
  consumptionPercentage: number;
  participatedExpenseCount: number;
}

export interface CategoryAnalysisItem {
  category: ExpenseCategory;
  label: string;
  totalMinor: number;
  count: number;
  percentage: number;
  averageMinor: number;
  expenses: ExpenseWithSplits[];
}

export interface DailySpendingItem {
  date: string; // YYYY-MM-DD
  dayNumber: number;
  totalMinor: number;
  count: number;
}

export interface TripFinalAnalytics {
  balanceReport: TripBalanceReport;
  totalTripCostMinor: number;
  totalExpenseCount: number;
  participantCount: number;
  averagePerParticipantMinor: number;
  perPersonAnalysis: PerPersonAnalysisItem[];
  categoryBreakdown: CategoryAnalysisItem[];
  dailyTrend: DailySpendingItem[];
  highestSpendingDay: DailySpendingItem | null;
  lowestSpendingDay: DailySpendingItem | null;
}

function enumerateDateRange(startDate: string, endDate: string): string[] {
  const start = new Date(`${startDate.slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${endDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [];
  }

  const dates: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 366) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

export function computeTripAnalytics(
  trip: Trip,
  members: TripMember[],
  expenses: ExpenseWithSplits[]
): TripFinalAnalytics {
  const balanceReport = calculateTripBalances({
    tripId: trip.id,
    members,
    expenses,
  });

  const { validExpenses } = validateExpensesForBalance(
    trip.id,
    members,
    expenses
  );

  const totalTripCostMinor = balanceReport.totalExpensesMinor;
  const totalExpenseCount = validExpenses.length;

  // Count members who either paid or consumed, or all trip members if none
  const participationCountByMember = new Map<string, number>();
  for (const m of members) {
    participationCountByMember.set(m.id, 0);
  }
  for (const exp of validExpenses) {
    for (const s of exp.splits) {
      participationCountByMember.set(
        s.memberId,
        (participationCountByMember.get(s.memberId) ?? 0) + 1
      );
    }
  }

  const activeParticipants = balanceReport.memberBalances.filter(
    (b) =>
      b.totalPaidMinor > 0 ||
      b.totalConsumedMinor > 0 ||
      b.memberStatus === "active"
  );
  const participantCount = Math.max(activeParticipants.length, members.length);
  const averagePerParticipantMinor =
    participantCount > 0
      ? Math.round(totalTripCostMinor / participantCount)
      : 0;

  const perPersonAnalysis: PerPersonAnalysisItem[] =
    balanceReport.memberBalances.map((mb) => ({
      memberId: mb.memberId,
      displayName: mb.displayName,
      totalPaidMinor: mb.totalPaidMinor,
      totalConsumedMinor: mb.totalConsumedMinor,
      netBalanceMinor: mb.netBalanceMinor,
      consumptionPercentage:
        totalTripCostMinor > 0
          ? Number(
              ((mb.totalConsumedMinor / totalTripCostMinor) * 100).toFixed(1)
            )
          : 0,
      participatedExpenseCount:
        participationCountByMember.get(mb.memberId) ?? 0,
    }));

  // Category-wise aggregation (all 6 categories always represented)
  const catMap = new Map<
    ExpenseCategory,
    { totalMinor: number; expenses: ExpenseWithSplits[] }
  >();
  for (const c of EXPENSE_CATEGORIES) {
    catMap.set(c.value, { totalMinor: 0, expenses: [] });
  }
  for (const exp of validExpenses) {
    const entry = catMap.get(exp.category);
    if (entry) {
      entry.totalMinor += exp.amountMinor;
      entry.expenses.push(exp);
    }
  }

  const categoryBreakdown: CategoryAnalysisItem[] = EXPENSE_CATEGORIES.map(
    (c) => {
      const data = catMap.get(c.value)!;
      const count = data.expenses.length;
      return {
        category: c.value,
        label: c.label,
        totalMinor: data.totalMinor,
        count,
        percentage:
          totalTripCostMinor > 0
            ? Number(((data.totalMinor / totalTripCostMinor) * 100).toFixed(1))
            : 0,
        averageMinor: count > 0 ? Math.round(data.totalMinor / count) : 0,
        expenses: data.expenses,
      };
    }
  );

  // Day-wise spending trend (include 0-spend days between startDate and endDate)
  const dayAgg = new Map<string, { totalMinor: number; count: number }>();
  for (const dateStr of enumerateDateRange(trip.startDate, trip.endDate)) {
    dayAgg.set(dateStr, { totalMinor: 0, count: 0 });
  }
  for (const exp of validExpenses) {
    const day = exp.expenseDate.slice(0, 10);
    const existing = dayAgg.get(day) ?? { totalMinor: 0, count: 0 };
    existing.totalMinor += exp.amountMinor;
    existing.count += 1;
    dayAgg.set(day, existing);
  }

  const sortedDays = Array.from(dayAgg.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const dailyTrend: DailySpendingItem[] = sortedDays.map(
    ([date, stats], idx) => ({
      date,
      dayNumber: idx + 1,
      totalMinor: stats.totalMinor,
      count: stats.count,
    })
  );

  let highestSpendingDay: DailySpendingItem | null = null;
  let lowestSpendingDay: DailySpendingItem | null = null;
  for (const day of dailyTrend) {
    if (!highestSpendingDay || day.totalMinor > highestSpendingDay.totalMinor) {
      highestSpendingDay = day;
    }
    if (!lowestSpendingDay || day.totalMinor < lowestSpendingDay.totalMinor) {
      lowestSpendingDay = day;
    }
  }

  return {
    balanceReport,
    totalTripCostMinor,
    totalExpenseCount,
    participantCount,
    averagePerParticipantMinor,
    perPersonAnalysis,
    categoryBreakdown,
    dailyTrend,
    highestSpendingDay,
    lowestSpendingDay,
  };
}
