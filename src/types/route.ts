import type { TransportMode } from "./itinerary";

export type RouteStatus =
  | "calculated"
  | "manual"
  | "pending"
  | "unavailable"
  | "error";

export interface GeoJsonLineString {
  type: "LineString";
  coordinates: [number, number][]; // [longitude, latitude]
}

export interface GeocodingResult {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  provider: "nominatim";
}

export interface RouteCalculationResult {
  distanceMeters: number | null;
  durationSeconds: number | null;
  geometry: GeoJsonLineString | null;
  provider: string;
  status: RouteStatus;
  errorMessage?: string;
}

export interface RouteLegRecord {
  id: string;
  tripId: string;
  fromStopId: string;
  toStopId: string;
  transportMode: TransportMode;
  distanceMeters: number | null;
  durationSeconds: number | null;
  geometry: GeoJsonLineString | null;
  routingProvider: string | null;
  routeStatus: RouteStatus;
  createdAt?: string;
  updatedAt?: string;
}
