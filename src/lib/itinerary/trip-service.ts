import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import type {
  RouteLeg,
  SupportedCurrency,
  TransportMode,
  Trip,
  TripMember,
  TripStop,
} from "@/types";
import type { GeoJsonLineString, RouteStatus } from "@/types/route";

export interface CreateTripPayload {
  name: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: SupportedCurrency;
}

export function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TRIP-${suffix}`;
}

export async function fetchUserTrips(): Promise<Trip[]> {
  const supabase = createBrowserSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) {
    throw new Error(error?.message || "Failed to load trips");
  }

  return data.map(mapDbTrip);
}

export async function createTripInSupabase(
  payload: CreateTripPayload
): Promise<Trip> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please sign in to create a trip.");
  }

  const joinCode = generateJoinCode();
  const { data: tripRow, error: tripError } = await supabase
    .from("trips")
    .insert({
      name: payload.name,
      origin: payload.origin,
      destination: payload.destination,
      start_date: payload.startDate,
      end_date: payload.endDate,
      currency: payload.currency,
      join_code: joinCode,
      created_by: user.id,
      status: "active",
      version: 1,
    })
    .select()
    .single();

  if (tripError || !tripRow) {
    throw new Error(tripError?.message || "Failed to create trip");
  }

  const displayName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Trip Admin";

  const { error: memberError } = await supabase.from("trip_members").insert({
    trip_id: tripRow.id,
    user_id: user.id,
    display_name: displayName,
    email: user.email,
    role: "admin",
    status: "active",
  });

  if (memberError) {
    throw new Error(memberError.message);
  }

  return mapDbTrip(tripRow);
}

export async function fetchTripWorkspace(tripId: string): Promise<{
  trip: Trip;
  members: TripMember[];
  stops: TripStop[];
  legs: RouteLeg[];
}> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const [tripRes, membersRes, stopsRes, legsRes] = await Promise.all([
    supabase.from("trips").select("*").eq("id", tripId).single(),
    supabase
      .from("trip_members")
      .select("*")
      .eq("trip_id", tripId)
      .order("joined_at", { ascending: true }),
    supabase
      .from("stops")
      .select("*")
      .eq("trip_id", tripId)
      .order("stop_order", { ascending: true }),
    supabase.from("route_legs").select("*").eq("trip_id", tripId),
  ]);

  if (tripRes.error || !tripRes.data) {
    throw new Error(tripRes.error?.message || "Trip not found or access denied.");
  }

  return {
    trip: mapDbTrip(tripRes.data),
    members: (membersRes.data ?? []).map(mapDbMember),
    stops: (stopsRes.data ?? []).map(mapDbStop),
    legs: (legsRes.data ?? []).map(mapDbLeg),
  };
}

export async function joinTripByCode(joinCode: string): Promise<Trip> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Please sign in to join a trip.");
  }

  const displayName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Member";

  const { data: joinedRows, error: joinError } = await supabase.rpc(
    "join_trip_by_code",
    {
      p_join_code: joinCode.trim().toUpperCase(),
      p_display_name: displayName,
    }
  );

  if (joinError || !Array.isArray(joinedRows) || joinedRows.length === 0) {
    throw new Error(joinError?.message || "Invalid join code or trip not found.");
  }

  return mapDbTrip(joinedRows[0] as Record<string, unknown>);
}

export async function saveStopsAndLegsInSupabase(
  tripId: string,
  expectedVersion: number,
  stops: TripStop[],
  legs: RouteLeg[]
): Promise<number> {
  const supabase = createBrowserSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const rpcStops = stops.map((s) => ({
    id: s.id,
    name: s.name,
    address: s.address ?? "",
    latitude: s.latitude,
    longitude: s.longitude,
    stop_order: s.order,
    arrival_at: s.arrivalAt ?? null,
    departure_at: s.departureAt ?? null,
    duration_minutes: s.durationMinutes ?? null,
    notes: s.notes ?? null,
  }));

  const rpcLegs = legs.map((l) => ({
    id: l.id,
    from_stop_id: l.fromStopId,
    to_stop_id: l.toStopId,
    transport_mode: l.transportMode,
    distance_meters: l.distanceMeters ?? null,
    duration_seconds: l.durationSeconds ?? null,
    geometry: l.geometry ?? null,
    routing_provider: l.routingProvider ?? null,
    route_status: l.routeStatus ?? "pending",
  }));

  const { data, error } = await supabase.rpc("save_trip_itinerary", {
    p_trip_id: tripId,
    p_expected_version: expectedVersion,
    p_stops: rpcStops,
    p_legs: rpcLegs,
  });

  if (error) {
    throw new Error(error.message);
  }

  return Number(data);
}

// DB Mappers
function mapDbTrip(row: Record<string, unknown>): Trip {
  return {
    id: String(row.id),
    name: String(row.name),
    origin: String(row.origin),
    destination: String(row.destination),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    currency: String(row.currency ?? "INR"),
    joinCode: String(row.join_code),
    createdBy: String(row.created_by),
    status: (row.status as Trip["status"]) ?? "active",
    version: typeof row.version === "number" ? row.version : 1,
    closedAt: row.closed_at ? String(row.closed_at) : null,
    closedBy: row.closed_by ? String(row.closed_by) : null,
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

function mapDbMember(row: Record<string, unknown>): TripMember {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    userId: row.user_id ? String(row.user_id) : null,
    displayName: String(row.display_name),
    email: row.email ? String(row.email) : null,
    role: (row.role as TripMember["role"]) ?? "member",
    joinedAt: String(row.joined_at),
    leftAt: row.left_at ? String(row.left_at) : null,
    status: (row.status as TripMember["status"]) ?? "active",
  };
}

function mapDbStop(row: Record<string, unknown>): TripStop {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    name: String(row.name),
    address: row.address ? String(row.address) : "",
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    order: Number(row.stop_order),
    arrivalAt: row.arrival_at ? String(row.arrival_at) : null,
    departureAt: row.departure_at ? String(row.departure_at) : null,
    durationMinutes:
      typeof row.duration_minutes === "number" ? row.duration_minutes : null,
    notes: row.notes ? String(row.notes) : null,
    createdBy: row.created_by ? String(row.created_by) : null,
  };
}

function mapDbLeg(row: Record<string, unknown>): RouteLeg {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    fromStopId: String(row.from_stop_id),
    toStopId: String(row.to_stop_id),
    transportMode: (row.transport_mode as TransportMode) ?? "car",
    distanceMeters:
      typeof row.distance_meters === "number" ? row.distance_meters : null,
    durationSeconds:
      typeof row.duration_seconds === "number" ? row.duration_seconds : null,
    geometry: (row.geometry as GeoJsonLineString | null) ?? null,
    routingProvider: row.routing_provider ? String(row.routing_provider) : null,
    routeStatus: (row.route_status as RouteStatus) ?? "pending",
  };
}
