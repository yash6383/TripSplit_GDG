# TripSplit Phase 6 — Security & Authorization Report

## Security Controls Verified in Code & SQL Migrations

1. **No Service-Role Key in Frontend:** Verified zero occurrences of `SUPABASE_SERVICE_ROLE_KEY` in `src/`. Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are read via `src/lib/env.ts`.
2. **Row-Level Security (RLS):** Enabled on all tables (`trips`, `trip_members`, `stops`, `route_legs`, `expenses`, `expense_splits`, `settlement_plans`, `settlement_transactions`, `settlement_events`) using `is_trip_member(uuid)` and `is_trip_admin(uuid)`.
3. **Atomic Server/DB Validation:**
   - `create_expense_with_splits` & `update_expense_with_splits` verify `auth.uid()`, trip membership, `trips.status = 'active'`, same-trip payer & participants, `SUM(share_minor) = amount_minor`, Admin-only `is_explicit_override`, and optimistic `version` locking.
   - `close_trip_and_save_settlement` & `reopen_trip` verify `is_trip_admin(p_trip_id)`, same-trip settlement members, and protect confirmed payments from silent overwrite.
   - `update_settlement_transaction_status` enforces payer-only `PAID` and receiver/admin-only `CONFIRMED`/`DISPUTED`.
   - `join_trip_by_code` (`SECURITY DEFINER`) allows joining by code without exposing private trips to non-members.
4. **CSV Export Formula-Injection Protection:** `buildTripReportCsv` escapes leading `=`, `+`, `-`, `@` characters.
5. **Live RLS Penetration Testing:** **BLOCKED** (requires `.env.local` with live Supabase project).
