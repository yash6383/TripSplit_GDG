import type { TransportMode } from "@/types";
import type { GeoJsonLineString, RouteCalculationResult } from "@/types/route";
import { isValidCoordinates } from "@/lib/maps/map-utils";

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: GeoJsonLineString;
  }>;
  message?: string;
}

const MODE_TO_OSRM_PROFILE: Partial<Record<TransportMode, string>> = {
  car: "driving",
  bike: "cycling",
  walking: "walking",
};

export interface StopPoint {
  latitude: number;
  longitude: number;
}

export async function fetchOsrmRoute(
  from: StopPoint,
  to: StopPoint,
  mode: TransportMode,
  fetchImpl: typeof fetch = fetch
): Promise<RouteCalculationResult> {
  if (
    !isValidCoordinates(from.latitude, from.longitude) ||
    !isValidCoordinates(to.latitude, to.longitude)
  ) {
    return {
      distanceMeters: null,
      durationSeconds: null,
      geometry: null,
      provider: "osrm",
      status: "error",
      errorMessage: "Invalid stop coordinates",
    };
  }

  const profile = MODE_TO_OSRM_PROFILE[mode];
  if (!profile) {
    return {
      distanceMeters: null,
      durationSeconds: null,
      geometry: null,
      provider: "manual",
      status: "manual",
      errorMessage: "Automated routing is not available for public transport modes.",
    };
  }

  const baseUrl =
    process.env.OSRM_BASE_URL?.replace(/\/$/, "") ||
    "https://router.project-osrm.org";
  const coords = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const url = `${baseUrl}/route/v1/${profile}/${coords}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        distanceMeters: null,
        durationSeconds: null,
        geometry: null,
        provider: "osrm",
        status: "error",
        errorMessage: `OSRM service returned HTTP ${response.status}`,
      };
    }

    const data = (await response.json()) as OsrmRouteResponse;
    if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
      return {
        distanceMeters: null,
        durationSeconds: null,
        geometry: null,
        provider: "osrm",
        status: "unavailable",
        errorMessage: data.message || "No route found between these stops",
      };
    }

    const best = data.routes[0];
    if (
      typeof best.distance !== "number" ||
      typeof best.duration !== "number" ||
      !best.geometry ||
      best.geometry.type !== "LineString" ||
      !Array.isArray(best.geometry.coordinates)
    ) {
      return {
        distanceMeters: null,
        durationSeconds: null,
        geometry: null,
        provider: "osrm",
        status: "error",
        errorMessage: "Invalid route geometry from provider",
      };
    }

    return {
      distanceMeters: Math.round(best.distance),
      durationSeconds: Math.round(best.duration),
      geometry: best.geometry,
      provider: "osrm",
      status: "calculated",
    };
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "Routing request timed out"
        : err instanceof Error
          ? err.message
          : "Routing provider unreachable";
    return {
      distanceMeters: null,
      durationSeconds: null,
      geometry: null,
      provider: "osrm",
      status: "error",
      errorMessage: message,
    };
  } finally {
    clearTimeout(timeout);
  }
}
