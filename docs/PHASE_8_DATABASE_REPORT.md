# TripSplit Phase 8 — Supabase Production Database Report

## Migrations Ready (`supabase/migrations/`)
1. `001_initial_schema.sql`: `trips`, `trip_members`, `stops`, `route_legs`, `is_trip_member`, `is_trip_admin`, RLS, Realtime.
2. `002_expenses_and_members.sql`: `expenses` (`amount_minor BIGINT > 0`), `expense_splits` (`share_minor BIGINT >= 0`), `create_expense_with_splits`, `update_expense_with_splits`, RLS, Realtime.
3. `003_join_trip_rpc.sql`: `join_trip_by_code` (`SECURITY DEFINER`) for safe invite-code joining.
4. `004_balance_indexes_and_rpc.sql`: `idx_expenses_paid_by_member`, `get_trip_member_balances` RPC.
5. `005_trip_settlement.sql`: `closed_at`, `closed_by`, `settlement_plans`, `settlement_transactions`, `settlement_events`, `close_trip_and_save_settlement`, `reopen_trip`, `update_settlement_transaction_status`, RLS, Realtime.
6. `006_itinerary_atomic_rpc.sql`: `save_trip_itinerary` atomic RPC with `FOR UPDATE` version lock.

**Status:** SQL migrations verified locally; live remote execution is **BLOCKED** pending Supabase project credentials.
