-- TripSplit Phase 2 Initial Schema: Trips, Members, Stops & Route Legs
-- Safe to run in Supabase SQL Editor or via `supabase db push`

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. TRIPS
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  join_code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. TRIP MEMBERS
CREATE TABLE IF NOT EXISTS public.trip_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  left_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left')),
  UNIQUE (trip_id, user_id)
);

-- 3. STOPS
CREATE TABLE IF NOT EXISTS public.stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  stop_order INTEGER NOT NULL CHECK (stop_order >= 0),
  arrival_at TIMESTAMPTZ,
  departure_at TIMESTAMPTZ,
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stops_unique_order_per_trip UNIQUE (trip_id, stop_order) DEFERRABLE INITIALLY DEFERRED
);

-- 4. ROUTE LEGS
CREATE TABLE IF NOT EXISTS public.route_legs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  from_stop_id UUID NOT NULL REFERENCES public.stops(id) ON DELETE CASCADE,
  to_stop_id UUID NOT NULL REFERENCES public.stops(id) ON DELETE CASCADE,
  transport_mode TEXT NOT NULL DEFAULT 'car' CHECK (
    transport_mode IN ('car', 'bus', 'train', 'flight', 'bike', 'walking')
  ),
  distance_meters BIGINT,
  duration_seconds INTEGER,
  geometry JSONB,
  routing_provider TEXT,
  route_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    route_status IN ('calculated', 'manual', 'pending', 'unavailable', 'error')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT route_legs_distinct_stops CHECK (from_stop_id <> to_stop_id),
  CONSTRAINT route_legs_unique_pair UNIQUE (trip_id, from_stop_id, to_stop_id)
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_trip_members_trip_user ON public.trip_members (trip_id, user_id);
CREATE INDEX IF NOT EXISTS idx_stops_trip_order ON public.stops (trip_id, stop_order);
CREATE INDEX IF NOT EXISTS idx_route_legs_trip ON public.route_legs (trip_id);

-- MEMBERSHIP HELPER FUNCTIONS (SECURITY DEFINER to avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.is_trip_member(p_trip_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.trip_members tm
    WHERE tm.trip_id = p_trip_id
      AND tm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_trip_admin(p_trip_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.trip_members tm
    WHERE tm.trip_id = p_trip_id
      AND tm.user_id = auth.uid()
      AND tm.role = 'admin'
  );
$$;

-- ENABLE ROW LEVEL SECURITY
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trip_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_legs ENABLE ROW LEVEL SECURITY;

-- TRIPS POLICIES
CREATE POLICY "Members can view their trips"
  ON public.trips FOR SELECT
  USING (public.is_trip_member(id) OR created_by = auth.uid());

CREATE POLICY "Authenticated users can create trips"
  ON public.trips FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Trip admins can update trips"
  ON public.trips FOR UPDATE
  USING (public.is_trip_admin(id));

CREATE POLICY "Trip admins can delete trips"
  ON public.trips FOR DELETE
  USING (public.is_trip_admin(id));

-- TRIP MEMBERS POLICIES
CREATE POLICY "Members can view trip roster"
  ON public.trip_members FOR SELECT
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Users can join or admins can add members"
  ON public.trip_members FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_trip_admin(trip_id)
  );

CREATE POLICY "Admins can update member roles and status"
  ON public.trip_members FOR UPDATE
  USING (public.is_trip_admin(trip_id));

CREATE POLICY "Admins can remove members"
  ON public.trip_members FOR DELETE
  USING (public.is_trip_admin(trip_id));

-- STOPS POLICIES (Active trip collaboration: members & admins can collaborate)
CREATE POLICY "Trip members can view stops"
  ON public.stops FOR SELECT
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can add stops"
  ON public.stops FOR INSERT
  WITH CHECK (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can update stops"
  ON public.stops FOR UPDATE
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can delete stops"
  ON public.stops FOR DELETE
  USING (public.is_trip_member(trip_id));

-- ROUTE LEGS POLICIES
CREATE POLICY "Trip members can view route legs"
  ON public.route_legs FOR SELECT
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can insert route legs"
  ON public.route_legs FOR INSERT
  WITH CHECK (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can update route legs"
  ON public.route_legs FOR UPDATE
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can delete route legs"
  ON public.route_legs FOR DELETE
  USING (public.is_trip_member(trip_id));

-- REALTIME PUBLICATION
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.trips;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.trip_members;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.stops;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.route_legs;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
