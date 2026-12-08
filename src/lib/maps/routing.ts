import type { TransportMode } from "@/types";
import type { RouteCalculationResult } from "@/types/route";
import { isAutomatedRoutingMode } from "@/lib/maps/map-utils";
import { fetchOsrmRoute, type StopPoint } from "@/lib/maps/providers/osrm";

export interface RoutingProvider {
  calculate(
    from: StopPoint,
    to: StopPoint,
    mode: TransportMode
  ): Promise<RouteCalculationResult>;
}

const defaultProvider: RoutingProvider = {
  calculate: (from, to, mode) => fetchOsrmRoute(from, to, mode),
};

export async function calculateRouteLeg(
  from: StopPoint,
  to: StopPoint,
  mode: TransportMode,
  provider: RoutingProvider = defaultProvider
): Promise<RouteCalculationResult> {
  if (!isAutomatedRoutingMode(mode)) {
    return {
      distanceMeters: null,
      durationSeconds: null,
      geometry: null,
      provider: "manual",
      status: "manual",
    };
  }

  return provider.calculate(from, to, mode);
}
