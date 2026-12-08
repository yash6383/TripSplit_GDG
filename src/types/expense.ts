export type ExpenseCategory =
  | "stay"
  | "food"
  | "transport"
  | "activities"
  | "shopping"
  | "other";

export type SplitType = "equal" | "exact";

export type ExpenseType = "regular" | "fixed";

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  description?: string | null;
  /** Integer minor units (e.g. paise for INR, cents for USD). Never use floats. */
  amountMinor: number;
  category: ExpenseCategory;
  /** UTC ISO timestamp representing when the expense occurred/relates to */
  expenseDate: string;
  paidByMemberId: string;
  splitType: SplitType;
  expenseType: ExpenseType;
  isFixedCost: boolean;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
  version: number;
}

export interface ExpenseSplit {
  id: string;
  expenseId: string;
  memberId: string;
  /** Integer minor units; sum of all splits must equal parent Expense.amountMinor */
  shareMinor: number;
  isExplicitOverride?: boolean;
  createdAt?: string;
}

export interface ExpenseWithSplits extends Expense {
  splits: ExpenseSplit[];
}
