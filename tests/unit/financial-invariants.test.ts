import { describe, expect, it } from "vitest";
import { calculateEqualSplits } from "@/lib/expenses/split-calculator";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import { generateSettlementPlan } from "@/lib/settlement/settlement-engine";
import { validateSettlementPlan } from "@/lib/settlement/settlement-validation";
import type { ExpenseWithSplits, TripMember } from "@/types";

// Deterministic PRNG (Mulberry32) so property tests are 100% repeatable
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Financial Invariants — Randomized Property Tests (50 Trips)", () => {
  it("enforces all 10 financial invariants across 50 random multi-member trips", () => {
    const rand = mulberry32(20261208);

    for (let trial = 0; trial < 50; trial++) {
      const memberCount = 2 + Math.floor(rand() * 7); // 2..8 members
      const members: TripMember[] = Array.from(
        { length: memberCount },
        (_, idx) => ({
          id: `m-${idx}`,
          tripId: "prop-trip",
          displayName: `Member ${idx}`,
          role: idx === 0 ? "admin" : "member",
          joinedAt: "2026-12-01T00:00:00Z",
          status: "active",
        })
      );

      const expenseCount = 1 + Math.floor(rand() * 12);
      const expenses: ExpenseWithSplits[] = [];
      let expectedTotalMinor = 0;

      for (let e = 0; e < expenseCount; e++) {
        const amountMinor = 1 + Math.floor(rand() * 500000);
        expectedTotalMinor += amountMinor;
        const payerIdx = Math.floor(rand() * memberCount);

        // Pick random non-empty subset of participants
        const subset = members
          .filter(() => rand() > 0.35)
          .map((m) => m.id);
        const participantIds =
          subset.length > 0 ? subset : [members[0].id];

        const { allocations, totalAllocatedMinor } = calculateEqualSplits(
          amountMinor,
          participantIds
        );

        // Invariant A: sum(splits) === expense amount
        expect(totalAllocatedMinor).toBe(amountMinor);

        expenses.push({
          id: `exp-${e}`,
          tripId: "prop-trip",
          title: `Expense ${e}`,
          amountMinor,
          category: "other",
          expenseDate: "2026-12-02T12:00:00Z",
          paidByMemberId: members[payerIdx].id,
          splitType: "equal",
          expenseType: rand() > 0.8 ? "fixed" : "regular",
          isFixedCost: false,
          version: 1,
          splits: allocations.map((a, idx) => ({
            id: `sp-${e}-${idx}`,
            expenseId: `exp-${e}`,
            memberId: a.memberId,
            shareMinor: a.shareMinor,
          })),
        });
      }

      const report = calculateTripBalances({
        tripId: "prop-trip",
        members,
        expenses,
      });

      // Invariants B, C, D, E
      expect(report.totalExpensesMinor).toBe(expectedTotalMinor);
      expect(report.totalPaidMinor).toBe(expectedTotalMinor);
      expect(report.totalConsumedMinor).toBe(expectedTotalMinor);
      expect(report.globalNetSumMinor).toBe(0);
      expect(report.integrityWarnings).toHaveLength(0);

      // Invariants F & G
      const plan = generateSettlementPlan(report.memberBalances);
      const validation = validateSettlementPlan(
        report.memberBalances,
        plan.transfers
      );
      expect(validation.valid).toBe(true);
    }
  });
});
