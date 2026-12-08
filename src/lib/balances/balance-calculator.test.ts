import { describe, expect, it } from "vitest";
import {
  calculateTripBalances,
  getMemberExpenseBreakdown,
} from "@/lib/balances/balance-calculator";
import { calculateEqualSplits } from "@/lib/expenses/split-calculator";
import type { ExpenseWithSplits, TripMember } from "@/types";

const aman: TripMember = {
  id: "m-aman",
  tripId: "trip-1",
  displayName: "Aman",
  role: "admin",
  joinedAt: "2026-12-08T00:00:00Z",
  status: "active",
};

const riya: TripMember = {
  id: "m-riya",
  tripId: "trip-1",
  displayName: "Riya",
  role: "member",
  joinedAt: "2026-12-08T00:00:00Z",
  status: "active",
};

const karan: TripMember = {
  id: "m-karan",
  tripId: "trip-1",
  displayName: "Karan",
  role: "member",
  joinedAt: "2026-12-08T00:00:00Z",
  leftAt: "2026-12-11T00:00:00Z",
  status: "left",
};

const neha: TripMember = {
  id: "m-neha",
  tripId: "trip-1",
  displayName: "Neha",
  role: "member",
  joinedAt: "2026-12-10T00:00:00Z", // Day 3
  status: "active",
};

function makeEqualExpense(params: {
  id: string;
  tripId?: string;
  title: string;
  amountMinor: number;
  paidByMemberId: string;
  participantIds: string[];
  expenseDate?: string;
  expenseType?: "regular" | "fixed";
}): ExpenseWithSplits {
  const { allocations } = calculateEqualSplits(
    params.amountMinor,
    params.participantIds
  );
  return {
    id: params.id,
    tripId: params.tripId ?? "trip-1",
    title: params.title,
    amountMinor: params.amountMinor,
    category: "food",
    expenseDate: params.expenseDate ?? "2026-12-08T18:00:00Z",
    paidByMemberId: params.paidByMemberId,
    splitType: "equal",
    expenseType: params.expenseType ?? "regular",
    isFixedCost: params.expenseType === "fixed",
    version: 1,
    splits: allocations.map((a, idx) => ({
      id: `${params.id}-s-${idx}`,
      expenseId: params.id,
      memberId: a.memberId,
      shareMinor: a.shareMinor,
    })),
  };
}

describe("Phase 4 Live Balance Calculation Engine", () => {
  it("Test 1: Simple positive balance without payer double counting", () => {
    const exp = makeEqualExpense({
      id: "e1",
      title: "Dinner",
      amountMinor: 300000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, karan.id],
    });
    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan],
      expenses: [exp],
    });

    const byId = new Map(report.memberBalances.map((b) => [b.memberId, b]));
    expect(byId.get(aman.id)?.netBalanceMinor).toBe(200000);
    expect(byId.get(riya.id)?.netBalanceMinor).toBe(-100000);
    expect(byId.get(karan.id)?.netBalanceMinor).toBe(-100000);
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 2: Payer not participating", () => {
    const exp = makeEqualExpense({
      id: "e2",
      title: "Tickets",
      amountMinor: 300000,
      paidByMemberId: aman.id,
      participantIds: [riya.id, karan.id],
    });
    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan],
      expenses: [exp],
    });
    const byId = new Map(report.memberBalances.map((b) => [b.memberId, b]));
    expect(byId.get(aman.id)?.totalConsumedMinor).toBe(0);
    expect(byId.get(aman.id)?.netBalanceMinor).toBe(300000);
    expect(byId.get(riya.id)?.netBalanceMinor).toBe(-150000);
    expect(byId.get(karan.id)?.netBalanceMinor).toBe(-150000);
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 3: Multiple expenses aggregated accurately", () => {
    const e1 = makeEqualExpense({
      id: "e1",
      title: "Hotel",
      amountMinor: 300000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, karan.id],
    });
    const e2 = makeEqualExpense({
      id: "e2",
      title: "Cab",
      amountMinor: 120000,
      paidByMemberId: riya.id,
      participantIds: [aman.id, riya.id],
    });

    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan],
      expenses: [e1, e2],
    });
    const byId = new Map(report.memberBalances.map((b) => [b.memberId, b]));
    // Aman: paid 300000, consumed 100000 + 60000 = 160000 -> +140000
    expect(byId.get(aman.id)?.netBalanceMinor).toBe(140000);
    // Riya: paid 120000, consumed 100000 + 60000 = 160000 -> -40000
    expect(byId.get(riya.id)?.netBalanceMinor).toBe(-40000);
    // Karan: paid 0, consumed 100000 -> -100000
    expect(byId.get(karan.id)?.netBalanceMinor).toBe(-100000);
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 4: Partial participation leaves non-participants at 0", () => {
    const exp = makeEqualExpense({
      id: "e1",
      title: "Coffee",
      amountMinor: 40000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id],
    });
    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan, neha],
      expenses: [exp],
    });
    const byId = new Map(report.memberBalances.map((b) => [b.memberId, b]));
    expect(byId.get(karan.id)?.totalConsumedMinor).toBe(0);
    expect(byId.get(neha.id)?.totalConsumedMinor).toBe(0);
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 5: Uneven split maintains exact zero global net balance", () => {
    const exp = makeEqualExpense({
      id: "e1",
      title: "Snacks",
      amountMinor: 100000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, karan.id],
    });
    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan],
      expenses: [exp],
    });
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 6 & 7: Late joiner & early leaver retain exact saved allocations", () => {
    const day1 = makeEqualExpense({
      id: "e1",
      title: "Day 1 Hotel",
      amountMinor: 900000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, karan.id],
      expenseDate: "2026-12-08T12:00:00Z",
    });
    const day4 = makeEqualExpense({
      id: "e2",
      title: "Day 4 Scooter",
      amountMinor: 120000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, neha.id],
      expenseDate: "2026-12-11T15:00:00Z",
    });

    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan, neha],
      expenses: [day1, day4],
    });
    const byId = new Map(report.memberBalances.map((b) => [b.memberId, b]));
    expect(byId.get(karan.id)?.totalConsumedMinor).toBe(300000);
    expect(byId.get(neha.id)?.totalConsumedMinor).toBe(40000);
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 8: Future-dated fixed expense is included in current balance", () => {
    const futureHotel = makeEqualExpense({
      id: "e-fixed",
      title: "Future Resort",
      amountMinor: 600000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, karan.id],
      expenseDate: "2027-01-10T12:00:00Z",
      expenseType: "fixed",
    });

    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan],
      expenses: [futureHotel],
      asOfDate: null,
    });
    expect(report.totalExpensesMinor).toBe(600000);
    expect(report.globalNetSumMinor).toBe(0);
  });

  it("Test 9 & 10: Expense editing and deletion update balances", () => {
    const original = makeEqualExpense({
      id: "e1",
      title: "Dinner",
      amountMinor: 300000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id],
    });
    const edited = makeEqualExpense({
      id: "e1",
      title: "Dinner",
      amountMinor: 200000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id],
    });

    const afterEdit = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya],
      expenses: [edited],
    });
    expect(
      afterEdit.memberBalances.find((b) => b.memberId === riya.id)
        ?.netBalanceMinor
    ).toBe(-100000);

    const afterDelete = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya],
      expenses: [],
    });
    expect(afterDelete.totalExpensesMinor).toBe(0);
    expect(afterDelete.settledCount).toBe(2);
    expect(original.amountMinor).toBe(300000);
  });

  it("Test 11: Historical as-of date cutoff excludes later expenses", () => {
    const dec8 = makeEqualExpense({
      id: "e1",
      title: "Dec 8",
      amountMinor: 200000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id],
      expenseDate: "2026-12-08T18:00:00Z",
    });
    const dec12 = makeEqualExpense({
      id: "e2",
      title: "Dec 12",
      amountMinor: 400000,
      paidByMemberId: riya.id,
      participantIds: [aman.id, riya.id],
      expenseDate: "2026-12-12T18:00:00Z",
    });

    const asOfDec10 = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya],
      expenses: [dec8, dec12],
      asOfDate: "2026-12-10T23:59:59Z",
    });
    expect(asOfDec10.totalExpensesMinor).toBe(200000);
    expect(
      asOfDec10.memberBalances.find((b) => b.memberId === aman.id)
        ?.netBalanceMinor
    ).toBe(100000);
  });

  it("Test 12: Zero balance results in SETTLED status", () => {
    const e1 = makeEqualExpense({
      id: "e1",
      title: "A",
      amountMinor: 200000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id],
    });
    const e2 = makeEqualExpense({
      id: "e2",
      title: "B",
      amountMinor: 200000,
      paidByMemberId: riya.id,
      participantIds: [aman.id, riya.id],
    });
    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya],
      expenses: [e1, e2],
    });
    expect(report.settledCount).toBe(2);
    expect(report.memberBalances.every((b) => b.balanceStatus === "SETTLED")).toBe(
      true
    );
  });

  it("Test 13: Multi-trip isolation ignores expenses from other trips", () => {
    const trip1Exp = makeEqualExpense({
      id: "e1",
      tripId: "trip-1",
      title: "Trip 1",
      amountMinor: 100000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id],
    });
    const trip2Exp = makeEqualExpense({
      id: "e2",
      tripId: "trip-2",
      title: "Trip 2",
      amountMinor: 500000,
      paidByMemberId: riya.id,
      participantIds: [aman.id, riya.id],
    });

    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya],
      expenses: [trip1Exp, trip2Exp],
    });
    expect(report.totalExpensesMinor).toBe(100000);
    expect(report.integrityWarnings).toHaveLength(1);
  });

  it("Test 14: Malformed legacy splits are flagged in integrityWarnings without fabricating data", () => {
    const broken: ExpenseWithSplits = {
      id: "e-broken",
      tripId: "trip-1",
      title: "Corrupt Entry",
      amountMinor: 100000,
      category: "other",
      expenseDate: "2026-12-08T10:00:00Z",
      paidByMemberId: aman.id,
      splitType: "exact",
      expenseType: "regular",
      isFixedCost: false,
      version: 1,
      splits: [
        {
          id: "s1",
          expenseId: "e-broken",
          memberId: aman.id,
          shareMinor: 50000, // sums to 50000 != 100000
        },
      ],
    };

    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya],
      expenses: [broken],
    });
    expect(report.totalExpensesMinor).toBe(0);
    expect(report.integrityWarnings).toHaveLength(1);
    expect(report.integrityWarnings[0]).toContain("Corrupt Entry");
  });

  it("Test 15 & 16: Member breakdown matches overall balance report and global sum = 0", () => {
    const e1 = makeEqualExpense({
      id: "e1",
      title: "Hotel",
      amountMinor: 900000,
      paidByMemberId: aman.id,
      participantIds: [aman.id, riya.id, karan.id],
    });
    const e2 = makeEqualExpense({
      id: "e2",
      title: "Dinner",
      amountMinor: 240000,
      paidByMemberId: riya.id,
      participantIds: [aman.id, riya.id, karan.id],
    });

    const report = calculateTripBalances({
      tripId: "trip-1",
      members: [aman, riya, karan],
      expenses: [e1, e2],
    });
    const breakdown = getMemberExpenseBreakdown(
      aman.id,
      "trip-1",
      [aman, riya, karan],
      [e1, e2]
    );
    const amanPos = report.memberBalances.find((b) => b.memberId === aman.id)!;

    expect(breakdown.totalPaidMinor).toBe(amanPos.totalPaidMinor);
    expect(breakdown.totalConsumedMinor).toBe(amanPos.totalConsumedMinor);
    expect(breakdown.netBalanceMinor).toBe(amanPos.netBalanceMinor);
    expect(report.globalNetSumMinor).toBe(0);
  });
});
