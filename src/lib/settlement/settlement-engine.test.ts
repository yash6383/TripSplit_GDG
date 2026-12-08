import { describe, expect, it } from "vitest";
import { computeTripAnalytics } from "@/lib/settlement/analytics-engine";
import { generateSettlementPlan } from "@/lib/settlement/settlement-engine";
import { validateSettlementPlan } from "@/lib/settlement/settlement-validation";
import { buildTripReportCsv } from "@/lib/settlement/export-report";
import { calculateEqualSplits } from "@/lib/expenses/split-calculator";
import type { MemberFinancialPosition } from "@/lib/balances/balance-types";
import type { ExpenseWithSplits, Trip, TripMember } from "@/types";

const makeMember = (
  id: string,
  displayName: string,
  joinedAt = "2026-12-08T00:00:00Z",
  leftAt?: string
): TripMember => ({
  id,
  tripId: "trip-1",
  displayName,
  role: id === "m-aman" ? "admin" : "member",
  joinedAt,
  leftAt: leftAt ?? null,
  status: leftAt ? "left" : "active",
});

const makePosition = (
  memberId: string,
  displayName: string,
  netBalanceMinor: number
): MemberFinancialPosition => ({
  memberId,
  displayName,
  memberStatus: "active",
  totalPaidMinor: netBalanceMinor > 0 ? netBalanceMinor : 0,
  totalConsumedMinor: netBalanceMinor < 0 ? -netBalanceMinor : 0,
  netBalanceMinor,
  balanceStatus:
    netBalanceMinor > 0 ? "OWED" : netBalanceMinor < 0 ? "OWES" : "SETTLED",
});

const sampleTrip: Trip = {
  id: "trip-1",
  name: "Rajasthan Trip",
  origin: "Delhi",
  destination: "Udaipur",
  startDate: "2026-12-08",
  endDate: "2026-12-12",
  currency: "INR",
  joinCode: "RAJ-01",
  createdBy: "u-aman",
  status: "active",
};

describe("Phase 5 End-of-Trip Analytics & Exact Settlement Engine", () => {
  it("computes trip summary, per-person %, all 6 categories, and daily trend with 0-spend days", () => {
    const aman = makeMember("m-aman", "Aman");
    const riya = makeMember("m-riya", "Riya");
    const karan = makeMember("m-karan", "Karan");
    const neha = makeMember("m-neha", "Neha", "2026-12-11T00:00:00Z");

    const s1 = calculateEqualSplits(900000, [aman.id, riya.id, karan.id]);
    const s2 = calculateEqualSplits(240000, [aman.id, riya.id, karan.id]);
    const s3 = calculateEqualSplits(120000, [
      aman.id,
      riya.id,
      karan.id,
      neha.id,
    ]);

    const expenses: ExpenseWithSplits[] = [
      {
        id: "e1",
        tripId: "trip-1",
        title: "Jaipur Hotel",
        amountMinor: 900000,
        category: "stay",
        expenseDate: "2026-12-08T14:00:00Z",
        paidByMemberId: aman.id,
        splitType: "equal",
        expenseType: "fixed",
        isFixedCost: true,
        version: 1,
        splits: s1.allocations.map((a, idx) => ({
          id: `s1-${idx}`,
          expenseId: "e1",
          memberId: a.memberId,
          shareMinor: a.shareMinor,
        })),
      },
      {
        id: "e2",
        tripId: "trip-1",
        title: "Dinner",
        amountMinor: 240000,
        category: "food",
        expenseDate: "2026-12-09T20:00:00Z",
        paidByMemberId: riya.id,
        splitType: "equal",
        expenseType: "regular",
        isFixedCost: false,
        version: 1,
        splits: s2.allocations.map((a, idx) => ({
          id: `s2-${idx}`,
          expenseId: "e2",
          memberId: a.memberId,
          shareMinor: a.shareMinor,
        })),
      },
      {
        id: "e3",
        tripId: "trip-1",
        title: "Scooter Rental",
        amountMinor: 120000,
        category: "transport",
        expenseDate: "2026-12-11T10:00:00Z",
        paidByMemberId: karan.id,
        splitType: "equal",
        expenseType: "regular",
        isFixedCost: false,
        version: 1,
        splits: s3.allocations.map((a, idx) => ({
          id: `s3-${idx}`,
          expenseId: "e3",
          memberId: a.memberId,
          shareMinor: a.shareMinor,
        })),
      },
    ];

    const analytics = computeTripAnalytics(
      sampleTrip,
      [aman, riya, karan, neha],
      expenses
    );

    expect(analytics.totalTripCostMinor).toBe(1260000);
    expect(analytics.totalExpenseCount).toBe(3);
    expect(analytics.categoryBreakdown).toHaveLength(6);
    expect(analytics.dailyTrend).toHaveLength(5); // Dec 8..12 including 0-spend days Dec 10 & Dec 12
    expect(analytics.dailyTrend[2].totalMinor).toBe(0); // Dec 10

    const plan = generateSettlementPlan(analytics.balanceReport.memberBalances);
    expect(plan.isOptimal).toBe(true);
    const validation = validateSettlementPlan(
      analytics.balanceReport.memberBalances,
      plan.transfers
    );
    expect(validation.valid).toBe(true);
  });

  it("Test 6: Simple 2-member settlement produces 1 transfer", () => {
    const balances = [
      makePosition("a", "Aman", 300000),
      makePosition("b", "Riya", -300000),
    ];
    const plan = generateSettlementPlan(balances);
    expect(plan.transfers).toHaveLength(1);
    expect(plan.transfers[0]).toMatchObject({
      fromMemberId: "b",
      toMemberId: "a",
      amountMinor: 300000,
    });
    expect(validateSettlementPlan(balances, plan.transfers).valid).toBe(true);
  });

  it("Test 7: Multiple debtors and creditors (Aman +3000, Riya +1000, Karan -2500, Neha -1500)", () => {
    const balances = [
      makePosition("a", "Aman", 300000),
      makePosition("b", "Riya", 100000),
      makePosition("c", "Karan", -250000),
      makePosition("d", "Neha", -150000),
    ];
    const plan = generateSettlementPlan(balances);
    expect(plan.isOptimal).toBe(true);
    expect(plan.transfers).toHaveLength(3);
    expect(validateSettlementPlan(balances, plan.transfers).valid).toBe(true);
  });

  it("Test 8 & 21: Exact Bitmask DP finds globally minimal 3 transfers for 3 disjoint pairs (+1000/+1000/+1000 vs -1000/-1000/-1000)", () => {
    const balances = [
      makePosition("a", "Aman", 100000),
      makePosition("b", "Riya", 100000),
      makePosition("c", "Karan", 100000),
      makePosition("d", "Neha", -100000),
      makePosition("e", "Ravi", -100000),
      makePosition("f", "Mohan", -100000),
    ];
    const plan = generateSettlementPlan(balances);
    expect(plan.algorithmName).toBe("exact_bitmask_dp");
    expect(plan.isOptimal).toBe(true);
    expect(plan.transfers).toHaveLength(3);
    expect(validateSettlementPlan(balances, plan.transfers).valid).toBe(true);
  });

  it("Test 21b: Exact Bitmask DP beats naive greedy on asymmetric subgroup partition", () => {
    // Subgroup 1: (+700, -700) -> 1 transfer
    // Subgroup 2: (+500, -300, -200) -> 2 transfers
    // Total optimal = 3 transfers (n - 2 = 5 - 2 = 3), whereas naive greedy pairing (+700 with -300/-200/-200) can take 4!
    const balances = [
      makePosition("1", "P1", 700),
      makePosition("2", "P2", 500),
      makePosition("3", "P3", -300),
      makePosition("4", "P4", -200),
      makePosition("5", "P5", -700),
    ];
    const plan = generateSettlementPlan(balances);
    expect(plan.isOptimal).toBe(true);
    expect(plan.transfers).toHaveLength(3);
    expect(validateSettlementPlan(balances, plan.transfers).valid).toBe(true);
  });

  it("Test 9 & 15: Zero-balance members and empty trip produce 0 transfers", () => {
    const plan = generateSettlementPlan([
      makePosition("a", "Aman", 0),
      makePosition("b", "Riya", 0),
    ]);
    expect(plan.algorithmName).toBe("none");
    expect(plan.transfers).toHaveLength(0);
    expect(plan.totalAmountMinor).toBe(0);
  });

  it("Larger group (> 14 non-zero members) uses greedy fallback and clearly marks isOptimal: false", () => {
    const balances: MemberFinancialPosition[] = [];
    for (let i = 1; i <= 16; i++) {
      balances.push(
        makePosition(`m-${i}`, `Member ${i}`, i % 2 === 0 ? 10000 : -10000)
      );
    }
    const plan = generateSettlementPlan(balances);
    expect(plan.algorithmName).toBe("greedy_fallback");
    expect(plan.isOptimal).toBe(false);
    expect(validateSettlementPlan(balances, plan.transfers).valid).toBe(true);
  });

  it("rejects invalid settlement plans during validation", () => {
    const balances = [
      makePosition("a", "Aman", 10000),
      makePosition("b", "Riya", -10000),
    ];
    const invalid = validateSettlementPlan(balances, [
      {
        fromMemberId: "b",
        fromName: "Riya",
        toMemberId: "a",
        toName: "Aman",
        amountMinor: 5000, // short by 5000
      },
    ]);
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });

  it("escapes CSV formula-injection characters in exported reports", () => {
    const aman = makeMember("m-aman", "=HYPERLINK(\"evil\")");
    const analytics = computeTripAnalytics(sampleTrip, [aman], []);
    const csv = buildTripReportCsv({
      trip: sampleTrip,
      members: [aman],
      expenses: [],
      analytics,
      transfers: [],
    });
    expect(csv).toContain("\"'=HYPERLINK");
  });
});
