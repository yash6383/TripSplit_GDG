import type { MemberFinancialPosition } from "@/lib/balances/balance-types";
import type { SettlementTransfer } from "@/types/settlement";

export interface SettlementValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSettlementPlan(
  memberBalances: MemberFinancialPosition[],
  transfers: SettlementTransfer[]
): SettlementValidationResult {
  const errors: string[] = [];
  const expectedNet = new Map<string, number>();
  let totalPositiveCredits = 0;

  for (const mb of memberBalances) {
    expectedNet.set(mb.memberId, mb.netBalanceMinor);
    if (mb.netBalanceMinor > 0) {
      totalPositiveCredits += mb.netBalanceMinor;
    }
  }

  const netAfter = new Map(expectedNet);
  let totalOutgoing = 0;

  for (const tx of transfers) {
    if (tx.fromMemberId === tx.toMemberId) {
      errors.push(`Self-payment detected for member ${tx.fromName}.`);
    }
    if (!Number.isInteger(tx.amountMinor) || tx.amountMinor <= 0) {
      errors.push(`Invalid non-positive transfer amount (${tx.amountMinor}).`);
    }
    if (!expectedNet.has(tx.fromMemberId) || !expectedNet.has(tx.toMemberId)) {
      errors.push("Transfer references an unknown trip member.");
      continue;
    }

    totalOutgoing += tx.amountMinor;
    // Debtor pays -> debt (negative balance) moves toward 0 (+amount)
    netAfter.set(
      tx.fromMemberId,
      (netAfter.get(tx.fromMemberId) ?? 0) + tx.amountMinor
    );
    // Creditor receives -> credit (positive balance) moves toward 0 (-amount)
    netAfter.set(
      tx.toMemberId,
      (netAfter.get(tx.toMemberId) ?? 0) - tx.amountMinor
    );
  }

  if (totalOutgoing !== totalPositiveCredits) {
    errors.push(
      `Total transfer sum (${totalOutgoing}) does not equal total positive balances (${totalPositiveCredits}).`
    );
  }

  for (const mb of memberBalances) {
    const remaining = netAfter.get(mb.memberId) ?? 0;
    if (remaining !== 0) {
      errors.push(
        `Member ${mb.displayName} has non-zero post-settlement balance (${remaining}).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
