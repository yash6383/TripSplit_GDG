export interface MemberBalance {
  memberId: string;
  displayName: string;
  totalPaidMinor: number;
  totalConsumedMinor: number;
  /** Positive = owed money; Negative = owes money */
  netBalanceMinor: number;
}

export type SettlementTransactionStatus =
  | "PENDING"
  | "PAID"
  | "CONFIRMED"
  | "DISPUTED";

export interface SettlementTransfer {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amountMinor: number;
}

export interface SettlementPlanResult {
  algorithmName: "exact_bitmask_dp" | "greedy_fallback" | "none";
  algorithmVersion: string;
  isOptimal: boolean;
  totalAmountMinor: number;
  transfers: SettlementTransfer[];
}

export interface PersistedSettlementTransaction {
  id: string;
  settlementPlanId: string;
  tripId: string;
  payerMemberId: string;
  receiverMemberId: string;
  amountMinor: number;
  status: SettlementTransactionStatus;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string | null;
}

export interface PersistedSettlementPlan {
  id: string;
  tripId: string;
  algorithmName: string;
  algorithmVersion: string;
  isOptimal: boolean;
  transactionCount: number;
  totalAmountMinor: number;
  status: "active" | "superseded";
  generatedAt: string;
  generatedBy?: string | null;
  transactions: PersistedSettlementTransaction[];
}
