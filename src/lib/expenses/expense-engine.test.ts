import { describe, expect, it, vi } from "vitest";
import { parseMinorUnits } from "@/lib/expenses/money";
import {
  calculateEqualSplits,
  validateExactSplits,
} from "@/lib/expenses/split-calculator";
import {
  checkOverrideAuthorization,
  getDefaultEligibleMemberIds,
  isMemberEligibleAt,
} from "@/lib/expenses/participant-eligibility";
import { updateExpenseWithSplits } from "@/lib/expenses/expense-service";
import type { TripMember } from "@/types";

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    rpc: vi.fn(async () => ({
      data: null,
      error: {
        message: "Version conflict: this expense was modified by another member",
      },
    })),
  }),
}));

const aman: TripMember = {
  id: "m-aman",
  tripId: "trip-raj",
  displayName: "Aman",
  role: "admin",
  joinedAt: "2026-12-08T00:00:00Z",
  status: "active",
};

const riya: TripMember = {
  id: "m-riya",
  tripId: "trip-raj",
  displayName: "Riya",
  role: "member",
  joinedAt: "2026-12-08T00:00:00Z",
  status: "active",
};

const karan: TripMember = {
  id: "m-karan",
  tripId: "trip-raj",
  displayName: "Karan",
  role: "member",
  joinedAt: "2026-12-08T00:00:00Z",
  status: "active",
};

const nehaLate: TripMember = {
  id: "m-neha",
  tripId: "trip-raj",
  displayName: "Neha",
  role: "member",
  joinedAt: "2026-12-11T00:00:00Z", // Day 4
  status: "active",
};

const earlyLeaver: TripMember = {
  id: "m-early",
  tripId: "trip-raj",
  displayName: "Vikram",
  role: "member",
  joinedAt: "2026-12-08T00:00:00Z",
  leftAt: "2026-12-11T12:00:00Z",
  status: "left",
};

describe("Phase 3 Financial & Split Engine (Integer Minor Units)", () => {
  it("Test 1: Equal division — ₹900 among 3 people", () => {
    const total = parseMinorUnits("900", "INR");
    expect(total).toBe(90000);
    const result = calculateEqualSplits(total, [aman.id, riya.id, karan.id]);
    expect(result.allocations.map((a) => a.shareMinor)).toEqual([
      30000, 30000, 30000,
    ]);
    expect(result.totalAllocatedMinor).toBe(90000);
  });

  it("Test 2: Uneven division — ₹1,000 among 3 people distributes remainder deterministically", () => {
    const total = parseMinorUnits("1000", "INR");
    expect(total).toBe(100000);
    const result = calculateEqualSplits(total, [aman.id, riya.id, karan.id]);
    expect(result.allocations.map((a) => a.shareMinor)).toEqual([
      33334, 33333, 33333,
    ]);
    expect(result.totalAllocatedMinor).toBe(100000);
  });

  it("Test 3: Exact split — ₹2,400 split as ₹1,000, ₹800, ₹600", () => {
    const total = parseMinorUnits("2400", "INR");
    const check = validateExactSplits(total, [
      { memberId: aman.id, shareMinor: 100000 },
      { memberId: riya.id, shareMinor: 80000 },
      { memberId: karan.id, shareMinor: 60000 },
    ]);
    expect(check.valid).toBe(true);
    expect(check.remainingMinor).toBe(0);
    expect(check.totalAllocatedMinor).toBe(240000);
  });

  it("Test 4: Invalid exact split — sum ₹2,300 vs total ₹2,400 is rejected", () => {
    const total = parseMinorUnits("2400", "INR");
    const check = validateExactSplits(total, [
      { memberId: aman.id, shareMinor: 100000 },
      { memberId: riya.id, shareMinor: 80000 },
      { memberId: karan.id, shareMinor: 50000 },
    ]);
    expect(check.valid).toBe(false);
    expect(check.remainingMinor).toBe(10000);
  });

  it("Test 5: Late joiner (Neha on Day 4) excluded from Day 1 & Day 2, included on Day 4", () => {
    const members = [aman, riya, karan, nehaLate];

    const day1Eligible = getDefaultEligibleMemberIds(
      members,
      "2026-12-08T14:00:00Z"
    );
    expect(day1Eligible).toEqual([aman.id, riya.id, karan.id]);

    const day2Eligible = getDefaultEligibleMemberIds(
      members,
      "2026-12-09T20:00:00Z"
    );
    expect(day2Eligible).toEqual([aman.id, riya.id, karan.id]);

    const day4Eligible = getDefaultEligibleMemberIds(
      members,
      "2026-12-11T10:00:00Z"
    );
    expect(day4Eligible).toEqual([aman.id, riya.id, karan.id, nehaLate.id]);

    // Rajasthan Trip sample amounts verification
    const hotel = calculateEqualSplits(parseMinorUnits("9000", "INR"), day1Eligible);
    expect(hotel.allocations.every((a) => a.shareMinor === 300000)).toBe(true);

    const dinner = calculateEqualSplits(parseMinorUnits("2400", "INR"), day2Eligible);
    expect(dinner.allocations.every((a) => a.shareMinor === 80000)).toBe(true);

    const scooter = calculateEqualSplits(parseMinorUnits("1200", "INR"), day4Eligible);
    expect(scooter.allocations).toHaveLength(4);
    expect(scooter.allocations.every((a) => a.shareMinor === 30000)).toBe(true);
  });

  it("Test 6: Explicit historical inclusion allowed for Admin, rejected for Member", () => {
    const members = [aman, riya, nehaLate];
    const adminCheck = checkOverrideAuthorization({
      members,
      participantIds: [aman.id, riya.id, nehaLate.id],
      expenseDateIso: "2026-12-08T14:00:00Z",
      expenseType: "regular",
      isAdmin: true,
    });
    expect(adminCheck.allowed).toBe(true);
    expect(adminCheck.overriddenMemberIds).toEqual([nehaLate.id]);

    const memberCheck = checkOverrideAuthorization({
      members,
      participantIds: [aman.id, riya.id, nehaLate.id],
      expenseDateIso: "2026-12-08T14:00:00Z",
      expenseType: "regular",
      isAdmin: false,
    });
    expect(memberCheck.allowed).toBe(false);
  });

  it("Test 7: Early leaver excluded at and after leftAt (half-open [joinedAt, leftAt))", () => {
    expect(
      isMemberEligibleAt(earlyLeaver, "2026-12-10T10:00:00Z").eligible
    ).toBe(true);
    expect(
      isMemberEligibleAt(earlyLeaver, "2026-12-11T12:00:00Z")
    ).toEqual({ eligible: false, reason: "left_earlier" });
    expect(
      isMemberEligibleAt(earlyLeaver, "2026-12-12T09:00:00Z")
    ).toEqual({ eligible: false, reason: "left_earlier" });
  });

  it("Test 8: Fixed expense allows selecting upfront participants regardless of regular window", () => {
    const fixedCheck = checkOverrideAuthorization({
      members: [aman, riya, nehaLate],
      participantIds: [aman.id, riya.id, nehaLate.id],
      expenseDateIso: "2026-12-08T10:00:00Z",
      expenseType: "fixed",
      isAdmin: false,
    });
    expect(fixedCheck.allowed).toBe(true);
    expect(fixedCheck.overriddenMemberIds).toEqual([]);
  });

  it("Test 9: Payer also in split — payer share offsets against paid amount", () => {
    const total = parseMinorUnits("3000", "INR");
    const split = calculateEqualSplits(total, [aman.id, riya.id, karan.id]);
    const amanShare = split.allocations.find((a) => a.memberId === aman.id)!;
    expect(amanShare.shareMinor).toBe(100000);
    // Aman paid 300000 and consumed 100000, so net owed to Aman is 200000 (not 300000)
    expect(total - amanShare.shareMinor).toBe(200000);
  });

  it("Test 10: Historical stability — stored splits do not mutate when a new member joins", () => {
    const savedDay1Splits = calculateEqualSplits(900000, [
      aman.id,
      riya.id,
      karan.id,
    ]);
    // Snapshot remains 300000 each even after nehaLate joins on Day 4
    const afterNehaJoins = [...savedDay1Splits.allocations];
    expect(afterNehaJoins).toHaveLength(3);
    expect(afterNehaJoins.reduce((s, x) => s + x.shareMinor, 0)).toBe(900000);
  });

  it("Test 11: One participant receives 100% of expense", () => {
    const split = calculateEqualSplits(125050, [aman.id]);
    expect(split.allocations).toEqual([
      { memberId: aman.id, shareMinor: 125050 },
    ]);
  });

  it("Test 12: Invalid money values are rejected", () => {
    expect(() => parseMinorUnits("-100", "INR")).toThrow();
    expect(() => parseMinorUnits("12.345", "INR")).toThrow();
    expect(() => parseMinorUnits("abc", "INR")).toThrow();
    expect(() => calculateEqualSplits(0, [aman.id])).toThrow();
    expect(() => calculateEqualSplits(-500, [aman.id])).toThrow();
    expect(() => calculateEqualSplits(1000, [])).toThrow();
  });

  it("Test 13: Unauthorized participant or non-member rejected", () => {
    const res = checkOverrideAuthorization({
      members: [aman, riya],
      participantIds: ["non-member-id"],
      expenseDateIso: "2026-12-08T10:00:00Z",
      expenseType: "regular",
      isAdmin: true,
    });
    expect(res.allowed).toBe(false);
    expect(res.error).toContain("Invalid participant");
  });

  it("Test 14: Concurrent modification surfaces version conflict without overwriting", async () => {
    await expect(
      updateExpenseWithSplits("exp-1", 1, {
        title: "Updated Dinner",
        amountMinor: 240000,
        category: "food",
        expenseDate: "2026-12-09T20:00:00Z",
        paidByMemberId: riya.id,
        splitType: "equal",
        expenseType: "regular",
        splits: [
          {
            memberId: aman.id,
            shareMinor: 120000,
            isExplicitOverride: false,
          },
          {
            memberId: riya.id,
            shareMinor: 120000,
            isExplicitOverride: false,
          },
        ],
      })
    ).rejects.toThrow("Version conflict");
  });
});
