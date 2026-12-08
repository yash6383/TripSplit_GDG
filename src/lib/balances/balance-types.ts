import type { ExpenseCategory, MemberStatus, TripMember } from "@/types";

export type BalanceStatus = "OWED" | "OWES" | "SETTLED";

export interface MemberFinancialPosition {
  memberId: string;
  userId?: string | null;
  displayName: string;
  memberStatus: MemberStatus;
  totalPaidMinor: number;
  totalConsumedMinor: number;
  /** totalPaidMinor - totalConsumedMinor */
  netBalanceMinor: number;
  balanceStatus: BalanceStatus;
}

export interface MemberExpenseBreakdownItem {
  expenseId: string;
  title: string;
  category: ExpenseCategory;
  expenseDate: string;
  expenseTotalMinor: number;
  paidByMemberId: string;
  paidByName: string;
  memberPaidMinor: number;
  memberConsumedMinor: number;
  netImpactMinor: number;
}

export interface TripBalanceReport {
  tripId: string;
  asOfDate: string | null;
  totalExpensesMinor: number;
  totalPaidMinor: number;
  totalConsumedMinor: number;
  globalNetSumMinor: number;
  owedCount: number;
  owesCount: number;
  settledCount: number;
  memberBalances: MemberFinancialPosition[];
  integrityWarnings: string[];
}

export interface BalanceCalculationInput {
  tripId: string;
  members: TripMember[];
  expenses: import("@/types").ExpenseWithSplits[];
  asOfDate?: string | null;
}
