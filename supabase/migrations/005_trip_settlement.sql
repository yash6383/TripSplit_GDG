-- TripSplit Phase 5 Additive Migration: Trip Closure, Settlement Plans, Transactions & Audit Events
-- Depends on 001_initial_schema.sql and 002_expenses_and_members.sql

-- 1. ADD CLOSURE METADATA TO TRIPS
ALTER TABLE public.trips
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. SETTLEMENT PLANS
CREATE TABLE IF NOT EXISTS public.settlement_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  algorithm_name TEXT NOT NULL,
  algorithm_version TEXT NOT NULL DEFAULT '1.0',
  is_optimal BOOLEAN NOT NULL DEFAULT true,
  transaction_count INTEGER NOT NULL CHECK (transaction_count >= 0),
  total_amount_minor BIGINT NOT NULL CHECK (total_amount_minor >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded')),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  generated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- 3. SETTLEMENT TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.settlement_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_plan_id UUID NOT NULL REFERENCES public.settlement_plans(id) ON DELETE CASCADE,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  payer_member_id UUID NOT NULL REFERENCES public.trip_members(id) ON DELETE RESTRICT,
  receiver_member_id UUID NOT NULL REFERENCES public.trip_members(id) ON DELETE RESTRICT,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'PAID', 'CONFIRMED', 'DISPUTED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ,
  CONSTRAINT settlement_no_self_payment CHECK (payer_member_id <> receiver_member_id)
);

-- 4. SETTLEMENT EVENTS (AUDIT LOG)
CREATE TABLE IF NOT EXISTS public.settlement_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.settlement_transactions(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_settlement_plans_trip ON public.settlement_plans (trip_id, generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_settlement_tx_plan ON public.settlement_transactions (settlement_plan_id);
CREATE INDEX IF NOT EXISTS idx_settlement_tx_trip ON public.settlement_transactions (trip_id);
CREATE INDEX IF NOT EXISTS idx_settlement_events_tx ON public.settlement_events (transaction_id, created_at DESC);

-- ENABLE RLS
ALTER TABLE public.settlement_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_events ENABLE ROW LEVEL SECURITY;

-- RLS POLICIES
CREATE POLICY "Trip members can view settlement plans"
  ON public.settlement_plans FOR SELECT
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can view settlement transactions"
  ON public.settlement_transactions FOR SELECT
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Trip members can view settlement events"
  ON public.settlement_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.settlement_transactions st
      WHERE st.id = transaction_id AND public.is_trip_member(st.trip_id)
    )
  );

-- ATOMIC RPC: CLOSE TRIP & PERSIST SETTLEMENT PLAN
CREATE OR REPLACE FUNCTION public.close_trip_and_save_settlement(
  p_trip_id UUID,
  p_algorithm_name TEXT,
  p_algorithm_version TEXT,
  p_is_optimal BOOLEAN,
  p_transactions JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_trip public.trips%ROWTYPE;
  v_plan_id UUID;
  v_tx_count INTEGER := 0;
  v_total_minor BIGINT := 0;
  v_has_confirmed BOOLEAN := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_trip_admin(p_trip_id) THEN
    RAISE EXCEPTION 'Only Trip Admins can close the trip and generate the final settlement';
  END IF;

  SELECT * INTO v_trip FROM public.trips WHERE id = p_trip_id FOR UPDATE;
  IF v_trip.id IS NULL THEN
    RAISE EXCEPTION 'Trip not found';
  END IF;

  IF v_trip.status = 'closed' THEN
    RAISE EXCEPTION 'Trip is already closed. Reopen it first to regenerate the settlement.';
  END IF;

  -- Check if an active plan already has confirmed payments (must not silently overwrite)
  SELECT EXISTS (
    SELECT 1
    FROM public.settlement_plans sp
    JOIN public.settlement_transactions st ON st.settlement_plan_id = sp.id
    WHERE sp.trip_id = p_trip_id
      AND sp.status = 'active'
      AND st.status IN ('PAID', 'CONFIRMED')
  ) INTO v_has_confirmed;

  IF v_has_confirmed THEN
    RAISE EXCEPTION 'An active settlement plan already has recorded payment confirmations';
  END IF;

  -- Mark any prior active plans as superseded (preserving history)
  UPDATE public.settlement_plans
  SET status = 'superseded'
  WHERE trip_id = p_trip_id AND status = 'active';

  SELECT
    COUNT(*),
    COALESCE(SUM((item->>'amount_minor')::BIGINT), 0)
  INTO v_tx_count, v_total_minor
  FROM jsonb_array_elements(COALESCE(p_transactions, '[]'::JSONB)) AS item;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(p_transactions, '[]'::JSONB)) AS item
    WHERE NOT EXISTS (
      SELECT 1 FROM public.trip_members tm
      WHERE tm.id = (item->>'payer_member_id')::UUID AND tm.trip_id = p_trip_id
    )
    OR NOT EXISTS (
      SELECT 1 FROM public.trip_members tm
      WHERE tm.id = (item->>'receiver_member_id')::UUID AND tm.trip_id = p_trip_id
    )
  ) THEN
    RAISE EXCEPTION 'All settlement transactions must reference members of this trip';
  END IF;

  UPDATE public.trips
  SET
    status = 'closed',
    closed_at = now(),
    closed_by = v_user_id,
    version = version + 1,
    updated_at = now()
  WHERE id = p_trip_id;

  INSERT INTO public.settlement_plans (
    trip_id, algorithm_name, algorithm_version, is_optimal,
    transaction_count, total_amount_minor, status, generated_by
  )
  VALUES (
    p_trip_id, p_algorithm_name, COALESCE(p_algorithm_version, '1.0'),
    p_is_optimal, v_tx_count, v_total_minor, 'active', v_user_id
  )
  RETURNING id INTO v_plan_id;

  IF v_tx_count > 0 THEN
    INSERT INTO public.settlement_transactions (
      settlement_plan_id, trip_id, payer_member_id, receiver_member_id,
      amount_minor, status
    )
    SELECT
      v_plan_id,
      p_trip_id,
      (item->>'payer_member_id')::UUID,
      (item->>'receiver_member_id')::UUID,
      (item->>'amount_minor')::BIGINT,
      'PENDING'
    FROM jsonb_array_elements(p_transactions) AS item;
  END IF;

  RETURN v_plan_id;
END;
$$;

-- ATOMIC RPC: REOPEN TRIP (ADMIN ONLY)
CREATE OR REPLACE FUNCTION public.reopen_trip(p_trip_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_trip_admin(p_trip_id) THEN
    RAISE EXCEPTION 'Only Trip Admins can reopen a closed trip';
  END IF;

  UPDATE public.trips
  SET
    status = 'active',
    closed_at = NULL,
    closed_by = NULL,
    version = version + 1,
    updated_at = now()
  WHERE id = p_trip_id AND status = 'closed';
END;
$$;

-- ATOMIC RPC: UPDATE SETTLEMENT TRANSACTION STATUS
CREATE OR REPLACE FUNCTION public.update_settlement_transaction_status(
  p_transaction_id UUID,
  p_new_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_tx public.settlement_transactions%ROWTYPE;
  v_caller_member_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_new_status NOT IN ('PAID', 'CONFIRMED', 'DISPUTED') THEN
    RAISE EXCEPTION 'Invalid settlement status transition';
  END IF;

  SELECT * INTO v_tx
  FROM public.settlement_transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF v_tx.id IS NULL THEN
    RAISE EXCEPTION 'Settlement transaction not found';
  END IF;

  SELECT id INTO v_caller_member_id
  FROM public.trip_members
  WHERE trip_id = v_tx.trip_id AND user_id = v_user_id
  LIMIT 1;

  IF v_caller_member_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: not a member of this trip';
  END IF;

  IF v_tx.status = p_new_status THEN
    RAISE EXCEPTION 'Transaction is already in % status', p_new_status;
  END IF;

  -- Role-based transition checks:
  -- Payer marks PENDING/DISPUTED -> PAID
  -- Receiver (or Trip Admin) marks PAID/PENDING -> CONFIRMED or DISPUTED
  IF p_new_status = 'PAID' THEN
    IF v_caller_member_id <> v_tx.payer_member_id AND NOT public.is_trip_admin(v_tx.trip_id) THEN
      RAISE EXCEPTION 'Only the payer or Trip Admin can mark a transfer as paid';
    END IF;
  ELSIF p_new_status IN ('CONFIRMED', 'DISPUTED') THEN
    IF v_caller_member_id <> v_tx.receiver_member_id AND NOT public.is_trip_admin(v_tx.trip_id) THEN
      RAISE EXCEPTION 'Only the receiver or Trip Admin can confirm or dispute receipt';
    END IF;
    IF v_tx.status = 'CONFIRMED' THEN
      RAISE EXCEPTION 'Confirmed transactions cannot be modified';
    END IF;
  END IF;

  UPDATE public.settlement_transactions
  SET
    status = p_new_status,
    updated_at = now(),
    confirmed_at = CASE WHEN p_new_status = 'CONFIRMED' THEN now() ELSE confirmed_at END
  WHERE id = p_transaction_id;

  INSERT INTO public.settlement_events (
    transaction_id, actor_user_id, previous_status, new_status, note
  )
  VALUES (
    p_transaction_id, v_user_id, v_tx.status, p_new_status, p_note
  );
END;
$$;

-- REALTIME PUBLICATION
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.settlement_plans;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.settlement_transactions;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
