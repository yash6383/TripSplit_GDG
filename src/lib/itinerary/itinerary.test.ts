import { describe, expect, it } from "vitest";
import {
  insertStopAt,
  reconcileRouteLegs,
  removeStopAndRebuild,
  reorderStops,
  summarizeItinerary,
} from "@/lib/itinerary/itinerary-logic";
import { stopInputSchema } from "@/lib/validations/itinerary";
import type { RouteLeg, TripStop } from "@/types";

const makeStop = (id: string, name: string, order: number): TripStop => ({
  id,
  tripId: "trip-1",
  name,
  latitude: 26.9 + order * 0.5,
  longitude: 75.7 + order * 0.5,
  order,
});

describe("Multi-stop itinerary management", () => {
  it("adds and inserts stops in the middle with sequential order", () => {
    const initial = [
      makeStop("s1", "Delhi", 0),
      makeStop("s2", "Jaipur", 1),
      makeStop("s3", "Udaipur", 2),
    ];

    const updated = insertStopAt(
      initial,
      {
        id: "s-ajmer",
        tripId: "trip-1",
        name: "Ajmer",
        latitude: 26.4499,
        longitude: 74.6399,
      },
      2
    );

    expect(updated.map((s) => s.name)).toEqual([
      "Delhi",
      "Jaipur",
      "Ajmer",
      "Udaipur",
    ]);
    expect(updated.map((s) => s.order)).toEqual([0, 1, 2, 3]);
  });

  it("reorders stops and rebuilds consecutive route legs cleanly", () => {
    const stops = [
      makeStop("s1", "Delhi", 0),
      makeStop("s2", "Agra", 1),
      makeStop("s3", "Jaipur", 2),
    ];
    const existingLegs: RouteLeg[] = [
      {
        id: "l1",
        tripId: "trip-1",
        fromStopId: "s1",
        toStopId: "s2",
        transportMode: "car",
        distanceMeters: 210000,
        durationSeconds: 12600,
        routeStatus: "calculated",
      },
      {
        id: "l2",
        tripId: "trip-1",
        fromStopId: "s2",
        toStopId: "s3",
        transportMode: "bus",
        routeStatus: "manual",
      },
    ];

    const reordered = reorderStops(stops, 1, 2); // Delhi -> Jaipur -> Agra
    expect(reordered.map((s) => s.name)).toEqual(["Delhi", "Jaipur", "Agra"]);

    const rebuilt = reconcileRouteLegs(reordered, existingLegs, "trip-1");
    expect(rebuilt).toHaveLength(2);
    expect(rebuilt[0].fromStopId).toBe("s1");
    expect(rebuilt[0].toStopId).toBe("s3");
    expect(rebuilt[0].routeStatus).toBe("pending");
    expect(rebuilt[1].fromStopId).toBe("s3");
    expect(rebuilt[1].toStopId).toBe("s2");
  });

  it("removes a stop and eliminates invalid connections", () => {
    const stops = [
      makeStop("s1", "Delhi", 0),
      makeStop("s2", "Agra", 1),
      makeStop("s3", "Jaipur", 2),
    ];
    const remaining = removeStopAndRebuild(stops, "s2");
    expect(remaining.map((s) => s.id)).toEqual(["s1", "s3"]);
    expect(remaining.map((s) => s.order)).toEqual([0, 1]);

    const legs = reconcileRouteLegs(remaining, [], "trip-1");
    expect(legs).toHaveLength(1);
    expect(legs[0].fromStopId).toBe("s1");
    expect(legs[0].toStopId).toBe("s3");
  });

  it("aggregates only calculated distances and durations in summary", () => {
    const stops = [
      makeStop("s1", "Delhi", 0),
      makeStop("s2", "Agra", 1),
      makeStop("s3", "Jaipur", 2),
    ];
    const legs: RouteLeg[] = [
      {
        id: "l1",
        tripId: "trip-1",
        fromStopId: "s1",
        toStopId: "s2",
        transportMode: "car",
        distanceMeters: 200000,
        durationSeconds: 10800,
        routeStatus: "calculated",
      },
      {
        id: "l2",
        tripId: "trip-1",
        fromStopId: "s2",
        toStopId: "s3",
        transportMode: "train",
        distanceMeters: null,
        durationSeconds: null,
        routeStatus: "manual",
      },
    ];

    const summary = summarizeItinerary(stops, legs);
    expect(summary.stopCount).toBe(3);
    expect(summary.legCount).toBe(2);
    expect(summary.calculatedLegCount).toBe(1);
    expect(summary.manualLegCount).toBe(1);
    expect(summary.totalCalculatedDistanceMeters).toBe(200000);
    expect(summary.totalCalculatedDurationSeconds).toBe(10800);
  });
});

describe("Stop coordinate and input validation", () => {
  it("rejects out-of-range latitude and longitude and empty name", () => {
    expect(
      stopInputSchema.safeParse({
        name: "",
        latitude: 28.6,
        longitude: 77.2,
      }).success
    ).toBe(false);

    expect(
      stopInputSchema.safeParse({
        name: "Invalid North",
        latitude: 95,
        longitude: 77.2,
      }).success
    ).toBe(false);

    expect(
      stopInputSchema.safeParse({
        name: "Invalid East",
        latitude: 28.6,
        longitude: 185,
      }).success
    ).toBe(false);

    expect(
      stopInputSchema.safeParse({
        name: "Valid Jaipur",
        latitude: 26.9124,
        longitude: 75.7873,
      }).success
    ).toBe(true);
  });
});
