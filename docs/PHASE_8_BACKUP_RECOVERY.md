# TripSplit Phase 8 — Backup & Recovery Strategy

1. **Database Backups:**
   - Supabase Free Tier does not include automated daily PITR backups (paid Pro/Add-on required — not enabled without user approval).
   - Manual/scheduled logical backup: export PostgreSQL schema + data via `pg_dump` or Supabase Dashboard -> Database -> Backups.
2. **Migration History:** All 6 deterministic SQL migrations are version-controlled in `supabase/migrations/001`–`006`.
3. **Application Rollback:** Vercel preserves every prior deployment; rolling back is 1 click in Vercel Deployments -> Promote to Production.
4. **Environment Recovery:** `.env.example` documents all required env keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`).
