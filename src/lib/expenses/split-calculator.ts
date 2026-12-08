export interface SplitAllocation {
  memberId: string;
  shareMinor: number;
}

export interface EqualSplitResult {
  allocations: SplitAllocation[];
  totalAllocatedMinor: number;
}

export interface ExactSplitValidation {
  valid: boolean;
  totalAllocatedMinor: number;
  remainingMinor: number;
  error?: string;
}

/**
 * Deterministic equal-split calculator using integer minor units only.
 * Remainder is distributed +1 minor unit to the first `remainder` participants
 * in deterministic order so sum(shares) === amountMinor ALWAYS.
 */
export function calculateEqualSplits(
  amountMinor: number,
  participantIds: string[]
): EqualSplitResult {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error("Expense amount must be a positive integer in minor units.");
  }

  const uniqueIds = Array.from(new Set(participantIds.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error("At least one participant is required.");
  }
  if (uniqueIds.length !== participantIds.length) {
    throw new Error("Duplicate participants are not allowed in a split.");
  }

  const count = uniqueIds.length;
  const baseShare = Math.floor(amountMinor / count);
  const remainder = amountMinor % count;

  const allocations: SplitAllocation[] = uniqueIds.map((memberId, index) => ({
    memberId,
    shareMinor: baseShare + (index < remainder ? 1 : 0),
  }));

  const totalAllocatedMinor = allocations.reduce(
    (sum, item) => sum + item.shareMinor,
    0
  );

  return {
    allocations,
    totalAllocatedMinor,
  };
}

/**
 * Validates manually entered exact split amounts in integer minor units.
 * Never silently adjusts user-entered amounts.
 */
export function validateExactSplits(
  amountMinor: number,
  entries: SplitAllocation[]
): ExactSplitValidation {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    return {
      valid: false,
      totalAllocatedMinor: 0,
      remainingMinor: 0,
      error: "Expense amount must be positive.",
    };
  }

  if (entries.length === 0) {
    return {
      valid: false,
      totalAllocatedMinor: 0,
      remainingMinor: amountMinor,
      error: "Select at least one participant.",
    };
  }

  const seen = new Set<string>();
  let totalAllocatedMinor = 0;

  for (const entry of entries) {
    if (seen.has(entry.memberId)) {
      return {
        valid: false,
        totalAllocatedMinor,
        remainingMinor: amountMinor - totalAllocatedMinor,
        error: "Duplicate participant in exact split.",
      };
    }
    seen.add(entry.memberId);

    if (!Number.isInteger(entry.shareMinor) || entry.shareMinor < 0) {
      return {
        valid: false,
        totalAllocatedMinor,
        remainingMinor: amountMinor - totalAllocatedMinor,
        error: "Split amounts must be non-negative integers.",
      };
    }

    totalAllocatedMinor += entry.shareMinor;
  }

  const remainingMinor = amountMinor - totalAllocatedMinor;
  if (remainingMinor !== 0) {
    return {
      valid: false,
      totalAllocatedMinor,
      remainingMinor,
      error:
        remainingMinor > 0
          ? "Allocated amounts are less than the expense total."
          : "Allocated amounts exceed the expense total.",
    };
  }

  return {
    valid: true,
    totalAllocatedMinor,
    remainingMinor: 0,
  };
}
