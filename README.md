# TripSplit

**Collaborative Group Trip Planner with Multi-Stop Routes and Smart Expense Settlement**  
Built for **GDG IIT Patna × Hack2Skill** (1-Day Hackathon).

---

## 1. Overview

TripSplit eliminates the chaos of planning group trips across chat threads and settling expenses in spreadsheets. It brings multi-stop route planning, late-joiner and early-leaver member management, deterministic expense splitting, live running balances, and minimised end-of-trip debt settlement into one mobile-first web application.

## 2. Implemented Features (Phases 1–5 Complete)

- **Trip & Group Management:** Create trips with base currency (`INR`, `USD`, `EUR`, `GBP`, `JPY`), invite collaborators via shareable `/join/[code]` links or join codes, manage `admin` / `member` roles, and record `joined_at` / `left_at` timestamps.
- **Multi-Stop Route Planner & Interactive Map:** Add, insert in the middle, edit, reorder, and delete unlimited stops; search locations via **OpenStreetMap Nominatim**; auto-calculate road routes (`car`, `bike`, `walking`) via **OSRM**; plan `bus`, `train`, and `flight` legs manually without fabricated metrics; visualize everything on an interactive **Leaflet** map with **Supabase Realtime** sync.
- **Smart Expense Engine (Integer Minor Units):** Record equal, exact, and fixed/upfront expenses (`stay`, `food`, `transport`, `activities`, `shopping`, `other`) using pure integer minor-unit arithmetic (`BIGINT`, zero floating-point math) and deterministic remainder distribution.
- **Late Joiner & Early Leaver Logic:** Uses a half-open membership interval `[joinedAt, leftAt)` so members are not auto-charged for expenses outside their participation window. Trip Admins can explicitly override historical participation (`is_explicit_override`), and saved `expense_splits` remain immutable.
- **Live Running Balances:** Real-time per-member `Paid`, `Consumed`, and `Net Balance` (`OWED`, `OWES`, `SETTLED`), historical as-of date cutoffs, Recharts visualizations, itemized member breakdowns, and global net-zero invariant validation (`sum(netBalanceMinor) === 0`).
- **End-of-Trip Analysis & Exact Minimum Settlement:** Admin-only atomic trip closure, Category Pie & Bar charts, Day-Wise Spending Trend chart (including zero-spend days), Paid vs. Consumed comparison, **Exact Bitmask DP** minimum-transfer algorithm (`n ≤ 14` non-zero members, with deterministic greedy fallback for `n > 14`), settlement payment tracking (`PENDING` / `PAID` / `CONFIRMED` / `DISPUTED`), CSV export, and print-to-PDF report.

## 3. Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict mode), Tailwind CSS v4, `shadcn/ui`, `Lucide React`, `Sonner`, `Recharts`
- **Maps & Routing:** `Leaflet`, `React Leaflet`, OpenStreetMap tiles, Nominatim geocoding (`/api/geocode`), OSRM routing (`/api/route`)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row-Level Security, Realtime, `SECURITY DEFINER` / `INVOKER` atomic RPCs)
- **Testing:** `Vitest` + `jsdom` (45 automated tests across 5 test suites)

## 4. Setup & Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY

# 3. Apply Supabase SQL migrations in order (via Supabase SQL Editor):
#   supabase/migrations/001_initial_schema.sql
#   supabase/migrations/002_expenses_and_members.sql
#   supabase/migrations/003_join_trip_rpc.sql
#   supabase/migrations/004_balance_indexes_and_rpc.sql
#   supabase/migrations/005_trip_settlement.sql

# 4. Run development server
npm run dev
```

*(Windows PowerShell note: if script execution is restricted for `npm.ps1`, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or use `npm.cmd`.)*

## 5. Verification Commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run all 45 Vitest unit/integration tests |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm run build` | Build production bundle |

## 6. Environment Variables

See `.env.example`:
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase public anon key
- `NEXT_PUBLIC_APP_URL` — App base URL (default `http://localhost:3000`)

Never commit `.env` or `.env.local`, and never expose `service_role` keys in client code.
