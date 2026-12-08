import { describe, expect, it } from "vitest";
import {
  insertStopAt,
  reconcileRouteLegs,
} from "@/lib/itinerary/itinerary-logic";
import { parseMinorUnits } from "@/lib/expenses/money";
import { calculateEqualSplits } from "@/lib/expenses/split-calculator";
import { getDefaultEligibleMemberIds } from "@/lib/expenses/participant-eligibility";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import { computeTripAnalytics } from "@/lib/settlement/analytics-engine";
import { generateSettlementPlan } from "@/lib/settlement/settlement-engine";
import { validateSettlementPlan } from "@/lib/settlement/settlement-validation";
import { buildTripReportCsv } from "@/lib/settlement/export-report";
import type {
  ExpenseWithSplits,
  RouteLeg,
  Trip,
  TripMember,
  TripStop,
} from "@/types";

describe("E2E-01: Complete Rajasthan Trip Journey (Phases 1–5 Integration)", () => {
  it("executes multi-stop route, middle stop insertion, late joiner, balances, analytics, and exact settlement", () => {
    // 1. Aman creates Rajasthan Trip (Day 1-6)
    const trip: Trip = {
      id: "trip-rajasthan",
      name: "Rajasthan Trip",
      origin: "Delhi",
      destination: "Udaipur",
      startDate: "2026-12-08",
      endDate: "2026-12-13",
      currency: "INR",
      joinCode: "RAJ-2026",
      createdBy: "u-aman",
      status: "active",
      version: 1,
    };

    const aman: TripMember = {
      id: "m-aman",
      tripId: trip.id,
      displayName: "Aman",
      role: "admin",
      joinedAt: "2026-12-08T08:00:00Z",
      status: "active",
    };
    const riya: TripMember = {
      id: "m-riya",
      tripId: trip.id,
      displayName: "Riya",
      role: "member",
      joinedAt: "2026-12-08T08:10:00Z",
      status: "active",
    };
    const karan: TripMember = {
      id: "m-karan",
      tripId: trip.id,
      displayName: "Karan",
      role: "member",
      joinedAt: "2026-12-08T08:20:00Z",
      status: "active",
    };

    let members: TripMember[] = [aman, riya, karan];

    // 2. Initial Route: Delhi -> Jaipur -> Pushkar -> Udaipur
    let stops: TripStop[] = [
      {
        id: "st-delhi",
        tripId: trip.id,
        name: "Delhi",
        latitude: 28.6139,
        longitude: 77.209,
        order: 0,
      },
      {
        id: "st-jaipur",
        tripId: trip.id,
        name: "Jaipur",
        latitude: 26.9124,
        longitude: 75.7873,
        order: 1,
      },
      {
        id: "st-pushkar",
        tripId: trip.id,
        name: "Pushkar",
        latitude: 26.4899,
        longitude: 74.5511,
        order: 2,
      },
      {
        id: "st-udaipur",
        tripId: trip.id,
        name: "Udaipur",
        latitude: 24.5854,
        longitude: 73.7125,
        order: 3,
      },
    ];

    let legs: RouteLeg[] = reconcileRouteLegs(stops, [], trip.id);
    legs[0] = { ...legs[0], transportMode: "train", routeStatus: "manual" };
    legs[1] = { ...legs[1], transportMode: "car", routeStatus: "pending" };
    legs[2] = { ...legs[2], transportMode: "bus", routeStatus: "manual" };

    // 3. Day 1: Aman adds Jaipur Hotel ₹9,000 (shared by Aman, Riya, Karan)
    const hotelAmount = parseMinorUnits("9000", "INR");
    const hotelEligible = getDefaultEligibleMemberIds(
      members,
      "2026-12-08T14:00:00Z"
    );
    const hotelSplits = calculateEqualSplits(hotelAmount, hotelEligible);

    const e1: ExpenseWithSplits = {
      id: "exp-hotel",
      tripId: trip.id,
      title: "Jaipur Hotel",
      amountMinor: hotelAmount,
      category: "stay",
      expenseDate: "2026-12-08T14:00:00Z",
      paidByMemberId: aman.id,
      splitType: "equal",
      expenseType: "fixed",
      isFixedCost: true,
      version: 1,
      splits: hotelSplits.allocations.map((a, i) => ({
        id: `s1-${i}`,
        expenseId: "exp-hotel",
        memberId: a.memberId,
        shareMinor: a.shareMinor,
      })),
    };

    // 4. Day 2: Riya pays ₹2,400 for Dinner
    const dinnerAmount = parseMinorUnits("2400", "INR");
    const dinnerEligible = getDefaultEligibleMemberIds(
      members,
      "2026-12-09T20:00:00Z"
    );
    const dinnerSplits = calculateEqualSplits(dinnerAmount, dinnerEligible);

    const e2: ExpenseWithSplits = {
      id: "exp-dinner",
      tripId: trip.id,
      title: "Jaipur Dinner",
      amountMinor: dinnerAmount,
      category: "food",
      expenseDate: "2026-12-09T20:00:00Z",
      paidByMemberId: riya.id,
      splitType: "equal",
      expenseType: "regular",
      isFixedCost: false,
      version: 1,
      splits: dinnerSplits.allocations.map((a, i) => ({
        id: `s2-${i}`,
        expenseId: "exp-dinner",
        memberId: a.memberId,
        shareMinor: a.shareMinor,
      })),
    };

    // 5. Day 3: Insert Ajmer between Jaipur and Pushkar
    stops = insertStopAt(
      stops,
      {
        id: "st-ajmer",
        tripId: trip.id,
        name: "Ajmer",
        latitude: 26.4499,
        longitude: 74.6399,
      },
      2
    );
    expect(stops.map((s) => s.name)).toEqual([
      "Delhi",
      "Jaipur",
      "Ajmer",
      "Pushkar",
      "Udaipur",
    ]);
    legs = reconcileRouteLegs(stops, legs, trip.id);
    expect(legs).toHaveLength(4);
    expect(legs[0].transportMode).toBe("train"); // Delhi -> Jaipur preserved!
    expect(legs[3].transportMode).toBe("bus"); // Pushkar -> Udaipur preserved!

    // 6. Day 4: Neha joins
    const neha: TripMember = {
      id: "m-neha",
      tripId: trip.id,
      displayName: "Neha",
      role: "member",
      joinedAt: "2026-12-11T08:00:00Z",
      status: "active",
    };
    members = [...members, neha];

    // Verify Neha is NOT eligible for Day 1 or Day 2
    expect(
      getDefaultEligibleMemberIds(members, "2026-12-08T14:00:00Z")
    ).not.toContain(neha.id);
    expect(
      getDefaultEligibleMemberIds(members, "2026-12-09T20:00:00Z")
    ).not.toContain(neha.id);

    // 7. Day 4: Karan pays ₹1,200 for Scooter Rental (all 4 share)
    const scooterAmount = parseMinorUnits("1200", "INR");
    const scooterEligible = getDefaultEligibleMemberIds(
      members,
      "2026-12-11T11:00:00Z"
    );
    expect(scooterEligible).toHaveLength(4);
    const scooterSplits = calculateEqualSplits(scooterAmount, scooterEligible);

    const e3: ExpenseWithSplits = {
      id: "exp-scooter",
      tripId: trip.id,
      title: "Scooter Rental",
      amountMinor: scooterAmount,
      category: "transport",
      expenseDate: "2026-12-11T11:00:00Z",
      paidByMemberId: karan.id,
      splitType: "equal",
      expenseType: "regular",
      isFixedCost: false,
      version: 1,
      splits: scooterSplits.allocations.map((a, i) => ({
        id: `s3-${i}`,
        expenseId: "exp-scooter",
        memberId: a.memberId,
        shareMinor: a.shareMinor,
      })),
    };

    const expenses = [e1, e2, e3];

    // 8. Live Balances:
    // Aman: paid 9000, consumed 3000 + 800 + 300 = 4100 -> +4900 (+490000)
    // Riya: paid 2400, consumed 3000 + 800 + 300 = 4100 -> -1700 (-170000)
    // Karan: paid 1200, consumed 3000 + 800 + 300 = 4100 -> -2900 (-290000)
    // Neha: paid 0, consumed 300 -> -300 (-30000)
    const balances = calculateTripBalances({
      tripId: trip.id,
      members,
      expenses,
    });
    expect(balances.globalNetSumMinor).toBe(0);
    const byId = new Map(balances.memberBalances.map((b) => [b.memberId, b]));
    expect(byId.get(aman.id)?.netBalanceMinor).toBe(490000);
    expect(byId.get(riya.id)?.netBalanceMinor).toBe(-170000);
    expect(byId.get(karan.id)?.netBalanceMinor).toBe(-290000);
    expect(byId.get(neha.id)?.netBalanceMinor).toBe(-30000);

    // 9. End-of-Trip Analytics & Minimised Settlement
    const analytics = computeTripAnalytics(trip, members, expenses);
    expect(analytics.totalTripCostMinor).toBe(1260000);
    expect(analytics.dailyTrend).toHaveLength(6);

    const plan = generateSettlementPlan(balances.memberBalances);
    expect(plan.isOptimal).toBe(true);
    expect(plan.transfers).toHaveLength(3); // Riya, Karan, Neha each pay Aman!
    expect(
      validateSettlementPlan(balances.memberBalances, plan.transfers).valid
    ).toBe(true);

    // 10. CSV Export
    const csv = buildTripReportCsv({
      trip,
      members,
      expenses,
      analytics,
      transfers: plan.transfers,
    });
    expect(csv).toContain("Rajasthan Trip");
    expect(csv).toContain("Jaipur Hotel");
    expect(csv).toContain("Scooter Rental");
  });
});
