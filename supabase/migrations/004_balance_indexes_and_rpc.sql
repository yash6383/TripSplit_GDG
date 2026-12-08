-- TripSplit Phase 4 Additive Migration: Balance Indexes & Authoritative RPC
-- Depends on 001_initial_schema.sql and 002_expenses_and_members.sql

-- 1. Index expenses by paid_by_member_id for fast payer aggregation
CREATE INDEX IF NOT EXISTS idx_expenses_paid_by_member
  ON public.expenses (paid_by_member_id);

-- 2. Authoritative server/database balance aggregation RPC
-- Enforces trip membership, supports optional p_as_of historical cutoff,
-- and aggregates total_paid_minor & total_consumed_minor from saved records.
CREATE OR REPLACE FUNCTION public.get_trip_member_balances(
  p_trip_id UUID,
  p_as_of TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  member_id UUID,
  user_id UUID,
  display_name TEXT,
  member_status TEXT,
  total_paid_minor BIGINT,
  total_consumed_minor BIGINT,
  net_balance_minor BIGINT
)
LANGUAGE plpgsql
SECURITY INVOKER
STABLE
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_trip_member(p_trip_id) THEN
    RAISE EXCEPTION 'Unauthorized: not a member of this trip';
  END IF;

  RETURN QUERY
  WITH paid_agg AS (
    SELECT
      e.paid_by_member_id AS m_id,
      COALESCE(SUM(e.amount_minor), 0)::BIGINT AS paid_minor
    FROM public.expenses e
    WHERE e.trip_id = p_trip_id
      AND (p_as_of IS NULL OR e.expense_date <= p_as_of)
    GROUP BY e.paid_by_member_id
  ),
  consumed_agg AS (
    SELECT
      es.member_id AS m_id,
      COALESCE(SUM(es.share_minor), 0)::BIGINT AS consumed_minor
    FROM public.expense_splits es
    JOIN public.expenses e ON e.id = es.expense_id
    WHERE e.trip_id = p_trip_id
      AND (p_as_of IS NULL OR e.expense_date <= p_as_of)
    GROUP BY es.member_id
  )
  SELECT
    tm.id AS member_id,
    tm.user_id,
    tm.display_name,
    tm.status AS member_status,
    COALESCE(p.paid_minor, 0)::BIGINT AS total_paid_minor,
    COALESCE(c.consumed_minor, 0)::BIGINT AS total_consumed_minor,
    (COALESCE(p.paid_minor, 0) - COALESCE(c.consumed_minor, 0))::BIGINT AS net_balance_minor
  FROM public.trip_members tm
  LEFT JOIN paid_agg p ON p.m_id = tm.id
  LEFT JOIN consumed_agg c ON c.m_id = tm.id
  WHERE tm.trip_id = p_trip_id
  ORDER BY tm.joined_at ASC;
END;
$$;
