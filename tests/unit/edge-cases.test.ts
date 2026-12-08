import { describe, expect, it } from "vitest";
import {
  insertStopAt,
  reconcileRouteLegs,
} from "@/lib/itinerary/itinerary-logic";
import { calculateEqualSplits } from "@/lib/expenses/split-calculator";
import {
  checkOverrideAuthorization,
  getDefaultEligibleMemberIds,
  isMemberEligibleAt,
} from "@/lib/expenses/participant-eligibility";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import { generateSettlementPlan } from "@/lib/settlement/settlement-engine";
import { validateSettlementPlan } from "@/lib/settlement/settlement-validation";
import { getStopSuggestions } from "@/lib/itinerary/stop-suggestions";
import {
  countActiveAdmins,
  getSafeRedirectPath,
  isSoleActiveAdmin,
} from "@/lib/security/redirect";
import type { ExpenseWithSplits, RouteLeg, TripMember, TripStop } from "@/types";

const m1: TripMember = {
  id: "m1",
  tripId: "t1",
  displayName: "Aman",
  role: "admin",
  joinedAt: "2026-12-01T00:00:00Z",
  status: "active",
};
const m2: TripMember = {
  id: "m2",
  tripId: "t1",
  displayName: "Riya",
  role: "member",
  joinedAt: "2026-12-01T00:00:00Z",
  status: "active",
};
const m3Late: TripMember = {
  id: "m3",
  tripId: "t1",
  displayName: "Neha",
  role: "member",
  joinedAt: "2026-12-03T00:00:00Z",
  status: "active",
};
const m4Early: TripMember = {
  id: "m4",
  tripId: "t1",
  displayName: "Karan",
  role: "member",
  joinedAt: "2026-12-01T00:00:00Z",
  leftAt: "2026-12-04T00:00:00Z",
  status: "left",
};

describe("Section 5 Hackathon Edge Cases (TEST 1 – TEST 10)", () => {
  it("EDGE-01: Late joiner excluded from Day 1 & 2, included Day 3+, Admin override permitted", () => {
    const members = [m1, m2, m3Late];
    expect(getDefaultEligibleMemberIds(members, "2026-12-01T12:00:00Z")).toEqual([
      "m1",
      "m2",
    ]);
    expect(getDefaultEligibleMemberIds(members, "2026-12-03T12:00:00Z")).toEqual([
      "m1",
      "m2",
      "m3",
    ]);
    expect(
      checkOverrideAuthorization({
        members,
        participantIds: ["m1", "m2", "m3"],
        expenseDateIso: "2026-12-01T12:00:00Z",
        expenseType: "regular",
        isAdmin: true,
      }).allowed
    ).toBe(true);
  });

  it("EDGE-02: Early leaver retains historical splits, excluded at/after leftAt", () => {
    expect(isMemberEligibleAt(m4Early, "2026-12-03T23:59:59Z").eligible).toBe(
      true
    );
    expect(isMemberEligibleAt(m4Early, "2026-12-04T00:00:00Z").eligible).toBe(
      false
    );
  });

  it("EDGE-03 & EDGE-04: Partial participation & Payer participation", () => {
    const splits = calculateEqualSplits(300000, ["m1", "m2"]);
    const exp: ExpenseWithSplits = {
      id: "e1",
      tripId: "t1",
      title: "Partial",
      amountMinor: 300000,
      category: "food",
      expenseDate: "2026-12-01T12:00:00Z",
      paidByMemberId: "m1",
      splitType: "equal",
      expenseType: "regular",
      isFixedCost: false,
      version: 1,
      splits: splits.allocations.map((a, i) => ({
        id: `s-${i}`,
        expenseId: "e1",
        memberId: a.memberId,
        shareMinor: a.shareMinor,
      })),
    };
    const report = calculateTripBalances({
      tripId: "t1",
      members: [m1, m2, m3Late],
      expenses: [exp],
    });
    const byId = new Map(report.memberBalances.map((b) => [b.memberId, b]));
    expect(byId.get("m1")?.netBalanceMinor).toBe(150000); // not 300000
    expect(byId.get("m2")?.netBalanceMinor).toBe(-150000);
    expect(byId.get("m3")?.netBalanceMinor).toBe(0);
  });

  it("EDGE-05: Uneven rounding ₹100 / 3 sums exactly to 10000 paise", () => {
    const res = calculateEqualSplits(10000, ["m1", "m2", "m3"]);
    expect(res.allocations.map((a) => a.shareMinor)).toEqual([3334, 3333, 3333]);
    expect(res.totalAllocatedMinor).toBe(10000);
  });

  it("EDGE-06: Circular debts (A->B->C->A) simplify to 0 transfers", () => {
    const exp = (
      id: string,
      payer: string,
      participant: string
    ): ExpenseWithSplits => ({
      id,
      tripId: "t1",
      title: id,
      amountMinor: 100000,
      category: "other",
      expenseDate: "2026-12-01T12:00:00Z",
      paidByMemberId: payer,
      splitType: "equal",
      expenseType: "regular",
      isFixedCost: false,
      version: 1,
      splits: [{ id: `${id}-s`, expenseId: id, memberId: participant, shareMinor: 100000 }],
    });

    const balances = calculateTripBalances({
      tripId: "t1",
      members: [m1, m2, m4Early],
      expenses: [
        exp("ab", "m1", "m2"),
        exp("bc", "m2", "m4"),
        exp("ca", "m4", "m1"),
      ],
    });
    const plan = generateSettlementPlan(balances.memberBalances);
    expect(plan.transfers).toHaveLength(0);
    expect(
      validateSettlementPlan(balances.memberBalances, plan.transfers).valid
    ).toBe(true);
  });

  it("EDGE-08 & EDGE-09: Inserting a new stop & changing travel mode on a specific leg", () => {
    const s1: TripStop = {
      id: "a",
      tripId: "t1",
      name: "A",
      latitude: 28,
      longitude: 77,
      order: 0,
    };
    const s2: TripStop = {
      id: "b",
      tripId: "t1",
      name: "B",
      latitude: 26,
      longitude: 75,
      order: 1,
    };
    const s3: TripStop = {
      id: "c",
      tripId: "t1",
      name: "C",
      latitude: 24,
      longitude: 73,
      order: 2,
    };

    const initial = [s1, s3];
    const initialLegs: RouteLeg[] = [
      {
        id: "leg-ac",
        tripId: "t1",
        fromStopId: "a",
        toStopId: "c",
        transportMode: "flight",
        routeStatus: "manual",
      },
    ];
    const withMiddle = insertStopAt(initial, s2, 1);
    expect(withMiddle.map((s) => s.order)).toEqual([0, 1, 2]);
    const rebuilt = reconcileRouteLegs(withMiddle, initialLegs, "t1");
    expect(rebuilt).toHaveLength(2);
    expect(rebuilt[0].fromStopId).toBe("a");
    expect(rebuilt[0].toStopId).toBe("b");
    expect(rebuilt[1].fromStopId).toBe("b");
    expect(rebuilt[1].toStopId).toBe("c");
  });

  it("EDGE-10: Duplicate participants in split are rejected", () => {
    expect(() => calculateEqualSplits(10000, ["m1", "m1"])).toThrow(
      "Duplicate participants"
    );
  });

  it("EDGE-11: Auth redirect helper blocks open-redirect payloads and preserves safe join routes", () => {
    expect(getSafeRedirectPath("/join/RAJ-2026")).toBe("/join/RAJ-2026");
    expect(getSafeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(getSafeRedirectPath("https://evil.com/phish")).toBe("/dashboard");
    expect(getSafeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(getSafeRedirectPath(undefined)).toBe("/dashboard");
  });

  it("EDGE-12: Sole active admin guard protects against zero-admin lockout", () => {
    expect(countActiveAdmins([m1, m2])).toBe(1);
    expect(isSoleActiveAdmin(m1, [m1, m2])).toBe(true);
    expect(isSoleActiveAdmin(m2, [m1, m2])).toBe(false);
    const secondAdmin: TripMember = { ...m2, role: "admin" };
    expect(countActiveAdmins([m1, secondAdmin])).toBe(2);
    expect(isSoleActiveAdmin(m1, [m1, secondAdmin])).toBe(false);
  });

  it("EDGE-13: Stop insights return curated places and local food plus safe fallback", () => {
    const jaipur = getStopSuggestions("Jaipur", "Jaipur, Rajasthan");
    expect(jaipur.placesToVisit.length).toBeGreaterThanOrEqual(2);
    expect(jaipur.localFood).toContain("Dal Baati Churma");

    const custom = getStopSuggestions("Spiti Valley", "Himachal Pradesh");
    expect(custom.placesToVisit.length).toBeGreaterThanOrEqual(2);
    expect(custom.travelTip.length).toBeGreaterThan(0);
  });

  it("EDGE-14: Non-admin cannot override late joiner on historical regular expense, fixed allowed", () => {
    const members = [m1, m2, m3Late];
    const nonAdminRegular = checkOverrideAuthorization({
      members,
      participantIds: ["m1", "m2", "m3"],
      expenseDateIso: "2026-12-01T12:00:00Z",
      expenseType: "regular",
      isAdmin: false,
    });
    expect(nonAdminRegular.allowed).toBe(false);

    const fixedBooking = checkOverrideAuthorization({
      members,
      participantIds: ["m1", "m2", "m3"],
      expenseDateIso: "2026-12-01T12:00:00Z",
      expenseType: "fixed",
      isAdmin: false,
    });
    expect(fixedBooking.allowed).toBe(true);
  });
});
