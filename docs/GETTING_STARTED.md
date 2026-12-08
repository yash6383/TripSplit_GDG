# Getting Started with TripSplit

This guide explains how to set up, configure, run, and verify TripSplit locally from a fresh clone.

---

## 1. Prerequisites

- **Node.js** `20.0+` (project verified on Node `24`) and **npm**
- **Git**
- A **Supabase** project (Free tier works) if you want full multi-user authentication, database persistence, and Realtime updates

> **Quick Evaluator Note:** Even without configuring Supabase credentials, running the app lets you explore the full interactive demo workspace at `http://localhost:3000/trips/demo/itinerary` (Itinerary, Expenses, Balances, Settlement & Report).

---

## 2. Clone & Install

```bash
git clone https://github.com/yash6383/TripSplit_GDG.git
cd TripSplit_GDG
npm install
```

---

## 3. Environment Configuration

Inspect `.env.example` in the repository root:

```env
# Supabase Configuration (Client & Server)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Optional: App URL for shareable invite links
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Create `.env.local` in the root folder and populate your Supabase URL and Anon Key from **Supabase Dashboard → Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> `.gitignore` excludes `.env*` files. Never commit `.env.local` or service-role keys.

---

## 4. Database Setup (Supabase SQL Migrations)

Open **Supabase Dashboard → SQL Editor** and execute each migration file in [`supabase/migrations/`](../supabase/migrations/) in strict numerical order:

1. `001_initial_schema.sql` — `trips`, `trip_members`, `stops`, `route_legs`, RLS policies, Realtime publication
2. `002_expenses_and_members.sql` — `expenses`, `expense_splits`, expense RPCs
3. `003_join_trip_rpc.sql` — `join_trip_by_code` RPC
4. `004_balance_indexes_and_rpc.sql` — balance indexes and `get_trip_member_balances` RPC
5. `005_trip_settlement.sql` — settlement tables, `close_trip_and_save_settlement`, `reopen_trip`, status RPCs
6. `006_itinerary_atomic_rpc.sql` — atomic `save_trip_itinerary` RPC with optimistic locking
7. `007_grant_permissions.sql` — `GRANT` privileges for `authenticated` and `anon`
8. `008_fix_create_expense_rpc.sql` — updated atomic expense RPC fixing `v_trip_id` ambiguity

Also verify under **Supabase → Authentication → Providers**:
- Enable **Email** provider.
- Add `http://localhost:3000/auth/callback` (and your production URL) to **Redirect URLs**.

---

## 5. Run the Application

### Development Server
```bash
npm run dev
```
Open:
- Landing Page: `http://localhost:3000`
- Pre-Filled Demo Workspace: `http://localhost:3000/trips/demo/itinerary`
- Health Endpoint: `http://localhost:3000/api/health`

### Production Build Check
```bash
npm run build
npm run start
```

---

## 6. Run Tests & Code Checks

```bash
# 54 tests across 8 suites (engine unit tests, property invariants, full E2E journey)
npm test

# Static linting
npm run lint

# TypeScript compilation check
npx tsc --noEmit
```

---

## 7. Common Windows Troubleshooting

- If PowerShell blocks `npm.ps1` due to execution policy, invoke `npm.cmd run dev` / `npx.cmd tsc --noEmit` instead of `npm` / `npx`.
- Keep `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"` in `next.config.ts` untouched on Windows (already configured).
