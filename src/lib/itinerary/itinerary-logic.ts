import type { RouteLeg, TransportMode, TripStop } from "@/types";
import { isAutomatedRoutingMode, MAX_ITINERARY_STOPS } from "@/lib/maps/map-utils";

export function normalizeStopOrders(stops: TripStop[]): TripStop[] {
  return [...stops]
    .sort((a, b) => a.order - b.order)
    .map((stop, index) => ({
      ...stop,
      order: index,
    }));
}

export function insertStopAt(
  stops: TripStop[],
  newStop: Omit<TripStop, "order">,
  insertIndex?: number
): TripStop[] {
  if (stops.length >= MAX_ITINERARY_STOPS) {
    throw new Error(`Maximum of ${MAX_ITINERARY_STOPS} stops reached per trip.`);
  }

  const ordered = normalizeStopOrders(stops);
  const targetIdx =
    insertIndex === undefined || insertIndex < 0 || insertIndex > ordered.length
      ? ordered.length
      : insertIndex;

  const updated = [
    ...ordered.slice(0, targetIdx),
    { ...newStop, order: targetIdx },
    ...ordered.slice(targetIdx),
  ];

  return updated.map((stop, idx) => ({ ...stop, order: idx }));
}

export function reorderStops(
  stops: TripStop[],
  fromIndex: number,
  toIndex: number
): TripStop[] {
  const ordered = normalizeStopOrders(stops);
  if (
    fromIndex < 0 ||
    fromIndex >= ordered.length ||
    toIndex < 0 ||
    toIndex >= ordered.length ||
    fromIndex === toIndex
  ) {
    return ordered;
  }

  const copy = [...ordered];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);

  return copy.map((stop, idx) => ({ ...stop, order: idx }));
}

export function removeStopAndRebuild(
  stops: TripStop[],
  stopId: string
): TripStop[] {
  const remaining = normalizeStopOrders(stops).filter((s) => s.id !== stopId);
  return remaining.map((stop, idx) => ({ ...stop, order: idx }));
}

export function reconcileRouteLegs(
  stops: TripStop[],
  existingLegs: RouteLeg[],
  tripId: string,
  createId: () => string = () => crypto.randomUUID()
): RouteLeg[] {
  const ordered = normalizeStopOrders(stops);
  if (ordered.length < 2) {
    return [];
  }

  const existingByPair = new Map<string, RouteLeg>();
  for (const leg of existingLegs) {
    if (leg.fromStopId !== leg.toStopId) {
      existingByPair.set(`${leg.fromStopId}->${leg.toStopId}`, leg);
    }
  }

  const legs: RouteLeg[] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    const fromStop = ordered[i];
    const toStop = ordered[i + 1];
    const key = `${fromStop.id}->${toStop.id}`;
    const existing = existingByPair.get(key);

    if (existing) {
      legs.push(existing);
    } else {
      const defaultMode: TransportMode = "car";
      legs.push({
        id: createId(),
        tripId,
        fromStopId: fromStop.id,
        toStopId: toStop.id,
        transportMode: defaultMode,
        distanceMeters: null,
        durationSeconds: null,
        geometry: null,
        routingProvider: isAutomatedRoutingMode(defaultMode) ? "osrm" : "manual",
        routeStatus: isAutomatedRoutingMode(defaultMode) ? "pending" : "manual",
      });
    }
  }

  return legs;
}

export interface ItinerarySummaryData {
  stopCount: number;
  legCount: number;
  calculatedLegCount: number;
  manualLegCount: number;
  totalCalculatedDistanceMeters: number;
  totalCalculatedDurationSeconds: number;
  modeDistribution: Record<TransportMode, number>;
}

export function summarizeItinerary(
  stops: TripStop[],
  legs: RouteLeg[]
): ItinerarySummaryData {
  const distribution: Record<TransportMode, number> = {
    car: 0,
    bus: 0,
    train: 0,
    flight: 0,
    bike: 0,
    walking: 0,
  };

  let calculatedLegCount = 0;
  let manualLegCount = 0;
  let totalCalculatedDistanceMeters = 0;
  let totalCalculatedDurationSeconds = 0;

  for (const leg of legs) {
    distribution[leg.transportMode] = (distribution[leg.transportMode] ?? 0) + 1;
    if (
      leg.routeStatus === "calculated" &&
      typeof leg.distanceMeters === "number" &&
      typeof leg.durationSeconds === "number"
    ) {
      calculatedLegCount += 1;
      totalCalculatedDistanceMeters += leg.distanceMeters;
      totalCalculatedDurationSeconds += leg.durationSeconds;
    } else if (leg.routeStatus === "manual" || !isAutomatedRoutingMode(leg.transportMode)) {
      manualLegCount += 1;
    }
  }

  return {
    stopCount: stops.length,
    legCount: legs.length,
    calculatedLegCount,
    manualLegCount,
    totalCalculatedDistanceMeters,
    totalCalculatedDurationSeconds,
    modeDistribution: distribution,
  };
}
