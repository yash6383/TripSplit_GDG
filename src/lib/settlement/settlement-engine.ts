import type { MemberFinancialPosition } from "@/lib/balances/balance-types";
import type {
  SettlementPlanResult,
  SettlementTransfer,
} from "@/types/settlement";

export const EXACT_DP_MAX_NON_ZERO = 14;
export const SETTLEMENT_ALGORITHM_VERSION = "1.0";

interface SignedAccount {
  memberId: string;
  displayName: string;
  balanceMinor: number;
}

function settleGroupGreedily(group: SignedAccount[]): SettlementTransfer[] {
  const creditors = group
    .filter((a) => a.balanceMinor > 0)
    .map((a) => ({ ...a }))
    .sort((a, b) => b.balanceMinor - a.balanceMinor || a.memberId.localeCompare(b.memberId));

  const debtors = group
    .filter((a) => a.balanceMinor < 0)
    .map((a) => ({ ...a, debtMinor: -a.balanceMinor }))
    .sort((a, b) => b.debtMinor - a.debtMinor || a.memberId.localeCompare(b.memberId));

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferMinor = Math.min(debtor.debtMinor, creditor.balanceMinor);

    if (transferMinor > 0 && debtor.memberId !== creditor.memberId) {
      transfers.push({
        fromMemberId: debtor.memberId,
        fromName: debtor.displayName,
        toMemberId: creditor.memberId,
        toName: creditor.displayName,
        amountMinor: transferMinor,
      });
    }

    debtor.debtMinor -= transferMinor;
    creditor.balanceMinor -= transferMinor;

    if (debtor.debtMinor === 0) i += 1;
    if (creditor.balanceMinor === 0) j += 1;
  }

  return transfers;
}

/**
 * Exact minimum-transaction debt simplification using Bitmask Dynamic Programming.
 * Finds the maximum number of disjoint zero-sum subsets (k), guaranteeing
 * the globally minimum number of transfers = n - k.
 */
function solveExactBitmaskDp(accounts: SignedAccount[]): SettlementTransfer[] {
  const n = accounts.length;
  const fullMask = (1 << n) - 1;

  const subsetSum = new Int32Array(1 << n);
  // Use standard number[] for 64-bit integer safety if balances exceed 32-bit int
  const sums = new Array<number>(1 << n).fill(0);
  for (let mask = 1; mask <= fullMask; mask++) {
    const lsb = mask & -mask;
    const bitIdx = Math.clz32(lsb) ^ 31;
    sums[mask] = sums[mask ^ lsb] + accounts[bitIdx].balanceMinor;
  }
  void subsetSum;

  const dp = new Int16Array(1 << n).fill(-1);
  const chosenSubmask = new Int32Array(1 << n).fill(0);
  dp[0] = 0;

  // Iterate masks in ascending order; anchor each transition on the lowest set bit
  // to avoid redundant symmetric partitions.
  for (let mask = 1; mask <= fullMask; mask++) {
    if (sums[mask] !== 0) continue;

    const lsb = mask & -mask;
    let bestGroups = 1;
    let bestSub = mask;

    for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if ((sub & lsb) === 0) continue;
      if (sums[sub] !== 0) continue;
      const rest = mask ^ sub;
      if (dp[rest] > 0 && 1 + dp[rest] > bestGroups) {
        bestGroups = 1 + dp[rest];
        bestSub = sub;
      }
    }

    dp[mask] = bestGroups;
    chosenSubmask[mask] = bestSub;
  }

  // Reconstruct disjoint zero-sum groups
  const groups: SignedAccount[][] = [];
  let remainingMask = fullMask;
  while (remainingMask > 0) {
    const sub = chosenSubmask[remainingMask] || remainingMask;
    const group: SignedAccount[] = [];
    for (let i = 0; i < n; i++) {
      if ((sub & (1 << i)) !== 0) {
        group.push(accounts[i]);
      }
    }
    groups.push(group);
    remainingMask ^= sub;
  }

  const allTransfers: SettlementTransfer[] = [];
  for (const group of groups) {
    allTransfers.push(...settleGroupGreedily(group));
  }

  return allTransfers;
}

/**
 * Generates an optimized settlement plan from Phase 4 member balances.
 * - Uses Exact Bitmask DP for n <= 14 non-zero members (globally minimal).
 * - Uses Deterministic Greedy Fallback for n > 14 (clearly labeled isOptimal: false).
 */
export function generateSettlementPlan(
  memberBalances: MemberFinancialPosition[]
): SettlementPlanResult {
  const nonZero: SignedAccount[] = memberBalances
    .filter((m) => m.netBalanceMinor !== 0)
    .map((m) => ({
      memberId: m.memberId,
      displayName: m.displayName,
      balanceMinor: m.netBalanceMinor,
    }))
    .sort((a, b) => a.memberId.localeCompare(b.memberId));

  const netSum = nonZero.reduce((sum, a) => sum + a.balanceMinor, 0);
  if (netSum !== 0) {
    throw new Error(
      `Cannot generate settlement: net balances sum to ${netSum} instead of 0.`
    );
  }

  if (nonZero.length === 0) {
    return {
      algorithmName: "none",
      algorithmVersion: SETTLEMENT_ALGORITHM_VERSION,
      isOptimal: true,
      totalAmountMinor: 0,
      transfers: [],
    };
  }

  const totalAmountMinor = nonZero
    .filter((a) => a.balanceMinor > 0)
    .reduce((sum, a) => sum + a.balanceMinor, 0);

  if (nonZero.length <= EXACT_DP_MAX_NON_ZERO) {
    const transfers = solveExactBitmaskDp(nonZero);
    return {
      algorithmName: "exact_bitmask_dp",
      algorithmVersion: SETTLEMENT_ALGORITHM_VERSION,
      isOptimal: true,
      totalAmountMinor,
      transfers,
    };
  }

  const transfers = settleGroupGreedily(nonZero);
  return {
    algorithmName: "greedy_fallback",
    algorithmVersion: SETTLEMENT_ALGORITHM_VERSION,
    isOptimal: false,
    totalAmountMinor,
    transfers,
  };
}
