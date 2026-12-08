-- TripSplit Phase 6 Additive Migration: Atomic Itinerary Save RPC
-- Ensures stops and route_legs are replaced atomically with optimistic version locking.

CREATE OR REPLACE FUNCTION public.save_trip_itinerary(
  p_trip_id UUID,
  p_expected_version INTEGER,
  p_stops JSONB,
  p_legs JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_current_version INTEGER;
  v_trip_status TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_trip_member(p_trip_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of this trip';
  END IF;

  SELECT version, status
  INTO v_current_version, v_trip_status
  FROM public.trips
  WHERE id = p_trip_id
  FOR UPDATE;

  IF v_current_version IS NULL THEN
    RAISE EXCEPTION 'Trip not found';
  END IF;

  IF v_trip_status <> 'active' THEN
    RAISE EXCEPTION 'Cannot modify itinerary of a closed trip';
  END IF;

  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'Another member updated this itinerary. Refreshing latest changes...';
  END IF;

  UPDATE public.trips
  SET version = v_current_version + 1, updated_at = now()
  WHERE id = p_trip_id;

  DELETE FROM public.route_legs WHERE trip_id = p_trip_id;
  DELETE FROM public.stops WHERE trip_id = p_trip_id;

  IF jsonb_array_length(COALESCE(p_stops, '[]'::JSONB)) > 0 THEN
    INSERT INTO public.stops (
      id, trip_id, name, address, latitude, longitude, stop_order,
      arrival_at, departure_at, duration_minutes, notes, created_by
    )
    SELECT
      (item->>'id')::UUID,
      p_trip_id,
      item->>'name',
      COALESCE(item->>'address', ''),
      (item->>'latitude')::DOUBLE PRECISION,
      (item->>'longitude')::DOUBLE PRECISION,
      (item->>'stop_order')::INTEGER,
      NULLIF(item->>'arrival_at', '')::TIMESTAMPTZ,
      NULLIF(item->>'departure_at', '')::TIMESTAMPTZ,
      NULLIF(item->>'duration_minutes', '')::INTEGER,
      NULLIF(item->>'notes', ''),
      auth.uid()
    FROM jsonb_array_elements(p_stops) AS item;
  END IF;

  IF jsonb_array_length(COALESCE(p_legs, '[]'::JSONB)) > 0 THEN
    INSERT INTO public.route_legs (
      id, trip_id, from_stop_id, to_stop_id, transport_mode,
      distance_meters, duration_seconds, geometry, routing_provider, route_status
    )
    SELECT
      (item->>'id')::UUID,
      p_trip_id,
      (item->>'from_stop_id')::UUID,
      (item->>'to_stop_id')::UUID,
      item->>'transport_mode',
      NULLIF(item->>'distance_meters', '')::BIGINT,
      NULLIF(item->>'duration_seconds', '')::INTEGER,
      item->'geometry',
      NULLIF(item->>'routing_provider', ''),
      COALESCE(item->>'route_status', 'pending')
    FROM jsonb_array_elements(p_legs) AS item;
  END IF;

  RETURN v_current_version + 1;
END;
$$;
