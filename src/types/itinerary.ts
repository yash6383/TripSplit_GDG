import type { GeoJsonLineString, RouteStatus } from "./route";

export type TransportMode =
  | "car"
  | "bus"
  | "train"
  | "flight"
  | "bike"
  | "walking";

export interface TripStop {
  id: string;
  tripId: string;
  name: string;
  address?: string;
  order: number;
  arrivalAt?: string | null; // ISO timestamp
  departureAt?: string | null; // ISO timestamp
  durationMinutes?: number | null;
  notes?: string | null;
  latitude: number;
  longitude: number;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RouteLeg {
  id: string;
  tripId: string;
  fromStopId: string;
  toStopId: string;
  transportMode: TransportMode;
  distanceMeters?: number | null;
  durationSeconds?: number | null;
  geometry?: GeoJsonLineString | null;
  routingProvider?: string | null;
  routeStatus?: RouteStatus;
}
