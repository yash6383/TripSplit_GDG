import type { ExpenseWithSplits, TripMember } from "@/types";

export interface ExpenseIntegrityResult {
  validExpenses: ExpenseWithSplits[];
  integrityWarnings: string[];
}

/**
 * Validates expense and split records before balance aggregation.
 * Never fabricates missing allocations or silently fixes mismatched totals.
 */
export function validateExpensesForBalance(
  tripId: string,
  members: TripMember[],
  expenses: ExpenseWithSplits[]
): ExpenseIntegrityResult {
  const memberIds = new Set(members.map((m) => m.id));
  const validExpenses: ExpenseWithSplits[] = [];
  const integrityWarnings: string[] = [];

  for (const exp of expenses) {
    if (exp.tripId !== tripId) {
      integrityWarnings.push(
        `Expense "${exp.title}" belongs to a different trip and was excluded.`
      );
      continue;
    }

    if (!Number.isInteger(exp.amountMinor) || exp.amountMinor <= 0) {
      integrityWarnings.push(
        `Expense "${exp.title}" has an invalid amount (${exp.amountMinor}) and was excluded.`
      );
      continue;
    }

    if (!memberIds.has(exp.paidByMemberId)) {
      integrityWarnings.push(
        `Expense "${exp.title}" references an unknown payer and was excluded.`
      );
      continue;
    }

    if (!Array.isArray(exp.splits) || exp.splits.length === 0) {
      integrityWarnings.push(
        `Expense "${exp.title}" has no saved participant allocations and was excluded.`
      );
      continue;
    }

    let splitSum = 0;
    let splitValid = true;
    const seenMembers = new Set<string>();

    for (const split of exp.splits) {
      if (!memberIds.has(split.memberId)) {
        integrityWarnings.push(
          `Expense "${exp.title}" includes an unknown participant and was excluded.`
        );
        splitValid = false;
        break;
      }
      if (seenMembers.has(split.memberId)) {
        integrityWarnings.push(
          `Expense "${exp.title}" contains duplicate participant splits and was excluded.`
        );
        splitValid = false;
        break;
      }
      seenMembers.add(split.memberId);

      if (!Number.isInteger(split.shareMinor) || split.shareMinor < 0) {
        integrityWarnings.push(
          `Expense "${exp.title}" contains a negative or non-integer share and was excluded.`
        );
        splitValid = false;
        break;
      }

      splitSum += split.shareMinor;
    }

    if (!splitValid) continue;

    if (splitSum !== exp.amountMinor) {
      integrityWarnings.push(
        `Expense "${exp.title}" split sum (${splitSum}) does not match total (${exp.amountMinor}) and was excluded.`
      );
      continue;
    }

    validExpenses.push(exp);
  }

  return { validExpenses, integrityWarnings };
}
