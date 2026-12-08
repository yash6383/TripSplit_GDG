-- TripSplit Additive Migration: Secure Join-by-Code RPC
-- Solves RLS chicken-and-egg where non-members cannot SELECT trips by join_code before joining.

CREATE OR REPLACE FUNCTION public.join_trip_by_code(
  p_join_code TEXT,
  p_display_name TEXT DEFAULT NULL
)
RETURNS SETOF public.trips
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
  v_trip public.trips%ROWTYPE;
  v_name TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to join a trip';
  END IF;

  SELECT * INTO v_trip
  FROM public.trips
  WHERE join_code = upper(trim(p_join_code));

  IF v_trip.id IS NULL THEN
    RAISE EXCEPTION 'Invalid join code or trip not found';
  END IF;

  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  v_name := COALESCE(
    NULLIF(trim(COALESCE(p_display_name, '')), ''),
    NULLIF(split_part(COALESCE(v_user_email, ''), '@', 1), ''),
    'Member'
  );

  INSERT INTO public.trip_members (
    trip_id, user_id, display_name, email, role, status
  )
  VALUES (
    v_trip.id, v_user_id, v_name, v_user_email, 'member', 'active'
  )
  ON CONFLICT (trip_id, user_id) DO UPDATE
  SET status = 'active',
      left_at = NULL;

  RETURN NEXT v_trip;
END;
$$;
