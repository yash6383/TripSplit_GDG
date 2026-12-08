-- TripSplit Migration 008: Fix create_expense_with_splits RPC (remove duplicate v_trip_id block)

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

GRANT EXECUTE ON FUNCTION public.create_expense_with_splits(
  UUID, TEXT, TEXT, BIGINT, TEXT, TIMESTAMPTZ, UUID, TEXT, TEXT, JSONB
) TO authenticated;
