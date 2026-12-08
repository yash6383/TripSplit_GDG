-- TripSplit Phase 3 Additive Migration: Expenses, Expense Splits & Atomic RPCs
-- Depends on 001_initial_schema.sql (trips, trip_members, is_trip_member, is_trip_admin)

-- 1. EXPENSES TABLE
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  category TEXT NOT NULL CHECK (
    category IN ('stay', 'food', 'transport', 'activities', 'shopping', 'other')
  ),
  expense_date TIMESTAMPTZ NOT NULL,
  paid_by_member_id UUID NOT NULL REFERENCES public.trip_members(id) ON DELETE RESTRICT,
  split_type TEXT NOT NULL CHECK (split_type IN ('equal', 'exact')),
  expense_type TEXT NOT NULL DEFAULT 'regular' CHECK (expense_type IN ('regular', 'fixed')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1
);

-- 2. EXPENSE SPLITS TABLE
CREATE TABLE IF NOT EXISTS public.expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.trip_members(id) ON DELETE RESTRICT,
  share_minor BIGINT NOT NULL CHECK (share_minor >= 0),
  is_explicit_override BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT expense_splits_unique_member_per_expense UNIQUE (expense_id, member_id)
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_expenses_trip_date ON public.expenses (trip_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_trip_category ON public.expenses (trip_id, category);
CREATE INDEX IF NOT EXISTS idx_expense_splits_expense ON public.expense_splits (expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_splits_member ON public.expense_splits (member_id);

-- ENABLE RLS
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;

-- EXPENSES RLS POLICIES
CREATE POLICY "Trip members can view expenses"
  ON public.expenses FOR SELECT
  USING (public.is_trip_member(trip_id));

CREATE POLICY "Active trip members can insert expenses on active trips"
  ON public.expenses FOR INSERT
  WITH CHECK (
    public.is_trip_member(trip_id)
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.status = 'active'
    )
  );

CREATE POLICY "Admins or creators can update expenses on active trips"
  ON public.expenses FOR UPDATE
  USING (
    (public.is_trip_admin(trip_id) OR created_by = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.status = 'active'
    )
  );

CREATE POLICY "Admins or creators can delete expenses on active trips"
  ON public.expenses FOR DELETE
  USING (
    (public.is_trip_admin(trip_id) OR created_by = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = trip_id AND t.status = 'active'
    )
  );

-- EXPENSE SPLITS RLS POLICIES
CREATE POLICY "Trip members can view expense splits"
  ON public.expense_splits FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      WHERE e.id = expense_id AND public.is_trip_member(e.trip_id)
    )
  );

CREATE POLICY "Trip members can insert expense splits on active trips"
  ON public.expense_splits FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.expenses e
      JOIN public.trips t ON t.id = e.trip_id
      WHERE e.id = expense_id
        AND public.is_trip_member(e.trip_id)
        AND t.status = 'active'
    )
  );

CREATE POLICY "Admins or creators can delete expense splits on active trips"
  ON public.expense_splits FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.expenses e
      JOIN public.trips t ON t.id = e.trip_id
      WHERE e.id = expense_id
        AND (public.is_trip_admin(e.trip_id) OR e.created_by = auth.uid())
        AND t.status = 'active'
    )
  );

-- ATOMIC RPC: CREATE EXPENSE WITH SPLITS
-- Enforces membership, active trip, valid payer/participants, exact sum = amount_minor, and admin-only override
CREATE OR REPLACE FUNCTION public.create_expense_with_splits(
  p_trip_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_amount_minor BIGINT,
  p_category TEXT,
  p_expense_date TIMESTAMPTZ,
  p_paid_by_member_id UUID,
  p_split_type TEXT,
  p_expense_type TEXT,
  p_splits JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_expense_id UUID;
  v_trip_status TEXT;
  v_split_sum BIGINT := 0;
  v_split_count INTEGER := 0;
  v_has_override BOOLEAN := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_trip_member(p_trip_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of this trip';
  END IF;

  SELECT status INTO v_trip_status FROM public.trips WHERE id = p_trip_id;
  IF v_trip_status IS NULL THEN
    RAISE EXCEPTION 'Trip not found';
  END IF;
  IF v_trip_status <> 'active' THEN
    RAISE EXCEPTION 'Cannot add expenses to a closed trip';
  END IF;

  IF p_amount_minor IS NULL OR p_amount_minor <= 0 THEN
    RAISE EXCEPTION 'Expense amount must be positive';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.trip_members
    WHERE id = p_paid_by_member_id AND trip_id = v_trip_id
  ) THEN
    RAISE EXCEPTION 'Payer is not a valid member of this trip';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_splits) AS item
    WHERE NOT EXISTS (
      SELECT 1 FROM public.trip_members tm
      WHERE tm.id = (item->>'member_id')::UUID AND tm.trip_id = v_trip_id
    )
  ) THEN
    RAISE EXCEPTION 'All split participants must belong to this trip';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.trip_members
    WHERE id = p_paid_by_member_id AND trip_id = p_trip_id
  ) THEN
    RAISE EXCEPTION 'Payer is not a valid member of this trip';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_splits) AS item
    WHERE NOT EXISTS (
      SELECT 1 FROM public.trip_members tm
      WHERE tm.id = (item->>'member_id')::UUID AND tm.trip_id = p_trip_id
    )
  ) THEN
    RAISE EXCEPTION 'All split participants must belong to this trip';
  END IF;

  SELECT
    COALESCE(SUM((item->>'share_minor')::BIGINT), 0),
    COUNT(*),
    COALESCE(BOOL_OR(COALESCE((item->>'is_explicit_override')::BOOLEAN, false)), false)
  INTO v_split_sum, v_split_count, v_has_override
  FROM jsonb_array_elements(p_splits) AS item;

  IF v_split_count = 0 THEN
    RAISE EXCEPTION 'At least one participant is required';
  END IF;

  IF v_split_sum <> p_amount_minor THEN
    RAISE EXCEPTION 'Split sum (%) does not equal expense total (%)', v_split_sum, p_amount_minor;
  END IF;

  IF v_has_override AND NOT public.is_trip_admin(p_trip_id) THEN
    RAISE EXCEPTION 'Only Trip Admins can explicitly override historical participation';
  END IF;

  INSERT INTO public.expenses (
    trip_id, title, description, amount_minor, category, expense_date,
    paid_by_member_id, split_type, expense_type, created_by, version
  )
  VALUES (
    p_trip_id, trim(p_title), NULLIF(trim(COALESCE(p_description, '')), ''),
    p_amount_minor, p_category, p_expense_date, p_paid_by_member_id,
    p_split_type, p_expense_type, auth.uid(), 1
  )
  RETURNING id INTO v_expense_id;

  INSERT INTO public.expense_splits (expense_id, member_id, share_minor, is_explicit_override)
  SELECT
    v_expense_id,
    (item->>'member_id')::UUID,
    (item->>'share_minor')::BIGINT,
    COALESCE((item->>'is_explicit_override')::BOOLEAN, false)
  FROM jsonb_array_elements(p_splits) AS item;

  RETURN v_expense_id;
END;
$$;

-- ATOMIC RPC: UPDATE EXPENSE WITH SPLITS (OPTIMISTIC VERSION LOCKING)
CREATE OR REPLACE FUNCTION public.update_expense_with_splits(
  p_expense_id UUID,
  p_expected_version INTEGER,
  p_title TEXT,
  p_description TEXT,
  p_amount_minor BIGINT,
  p_category TEXT,
  p_expense_date TIMESTAMPTZ,
  p_paid_by_member_id UUID,
  p_split_type TEXT,
  p_expense_type TEXT,
  p_splits JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_trip_id UUID;
  v_created_by UUID;
  v_trip_status TEXT;
  v_current_version INTEGER;
  v_split_sum BIGINT := 0;
  v_split_count INTEGER := 0;
  v_has_override BOOLEAN := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT trip_id, created_by, version
  INTO v_trip_id, v_created_by, v_current_version
  FROM public.expenses
  WHERE id = p_expense_id
  FOR UPDATE;

  IF v_trip_id IS NULL THEN
    RAISE EXCEPTION 'Expense not found';
  END IF;

  IF NOT (public.is_trip_admin(v_trip_id) OR v_created_by = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized to edit this expense';
  END IF;

  SELECT status INTO v_trip_status FROM public.trips WHERE id = v_trip_id;
  IF v_trip_status <> 'active' THEN
    RAISE EXCEPTION 'Cannot edit expenses on a closed trip';
  END IF;

  IF v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'Version conflict: this expense was modified by another member';
  END IF;

  IF p_amount_minor IS NULL OR p_amount_minor <= 0 THEN
    RAISE EXCEPTION 'Expense amount must be positive';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.trip_members
    WHERE id = p_paid_by_member_id AND trip_id = v_trip_id
  ) THEN
    RAISE EXCEPTION 'Payer is not a valid member of this trip';
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_splits) AS item
    WHERE NOT EXISTS (
      SELECT 1 FROM public.trip_members tm
      WHERE tm.id = (item->>'member_id')::UUID AND tm.trip_id = v_trip_id
    )
  ) THEN
    RAISE EXCEPTION 'All split participants must belong to this trip';
  END IF;

  SELECT
    COALESCE(SUM((item->>'share_minor')::BIGINT), 0),
    COUNT(*),
    COALESCE(BOOL_OR(COALESCE((item->>'is_explicit_override')::BOOLEAN, false)), false)
  INTO v_split_sum, v_split_count, v_has_override
  FROM jsonb_array_elements(p_splits) AS item;

  IF v_split_count = 0 THEN
    RAISE EXCEPTION 'At least one participant is required';
  END IF;

  IF v_split_sum <> p_amount_minor THEN
    RAISE EXCEPTION 'Split sum (%) does not equal expense total (%)', v_split_sum, p_amount_minor;
  END IF;

  IF v_has_override AND NOT public.is_trip_admin(v_trip_id) THEN
    RAISE EXCEPTION 'Only Trip Admins can explicitly override historical participation';
  END IF;

  UPDATE public.expenses
  SET
    title = trim(p_title),
    description = NULLIF(trim(COALESCE(p_description, '')), ''),
    amount_minor = p_amount_minor,
    category = p_category,
    expense_date = p_expense_date,
    paid_by_member_id = p_paid_by_member_id,
    split_type = p_split_type,
    expense_type = p_expense_type,
    updated_at = now(),
    version = v_current_version + 1
  WHERE id = p_expense_id;

  DELETE FROM public.expense_splits WHERE expense_id = p_expense_id;

  INSERT INTO public.expense_splits (expense_id, member_id, share_minor, is_explicit_override)
  SELECT
    p_expense_id,
    (item->>'member_id')::UUID,
    (item->>'share_minor')::BIGINT,
    COALESCE((item->>'is_explicit_override')::BOOLEAN, false)
  FROM jsonb_array_elements(p_splits) AS item;

  RETURN v_current_version + 1;
END;
$$;

-- REALTIME PUBLICATION
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.expense_splits;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
