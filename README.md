# TripSplit

**Plan Together. Travel Together. Split Fairly.**

TripSplit is a collaborative multi-stop group trip planner, shared expense ledger, and exact-settlement platform built for the **GDG IIT Patna × Hack2Skill** hackathon.

- **GitHub Repository:** [https://github.com/yash6383/TripSplit_GDG](https://github.com/yash6383/TripSplit_GDG)
- **Live Production URL:** [https://trip-split-gdg.vercel.app](https://trip-split-gdg.vercel.app)
- **Interactive No-Signup Demo Route:** [https://trip-split-gdg.vercel.app/trips/demo/itinerary](https://trip-split-gdg.vercel.app/trips/demo/itinerary) *(explorable across Itinerary, Expenses, Balances, and Settlement & Report tabs)*

---

## 1. Introduction

Organizing a multi-city group trip rarely stays static. Friends add or reorder stops mid-journey, switch between road driving, buses, trains, or flights on different legs, join halfway through the trip, leave early, and pay unevenly for hotels, food, and local transport.

**TripSplit** unifies **collaborative route planning** and **chronological expense accounting** inside a single shared workspace backed by PostgreSQL Row-Level Security (RLS), atomic SQL RPCs, integer-paise financial arithmetic, and Supabase Realtime synchronization.

---

## 2. Problem Statement

Group travel planning and expense management break down when handled across disconnected chat threads, maps, and basic split apps:

1. **Multi-stop itineraries evolve live:** Groups insert intermediate stops (e.g., adding *Ajmer* between *Jaipur* and *Pushkar*) and change travel modes between consecutive legs (`Car`, `Bus`, `Train`, `Flight`, `Bike`, `Walk`).
2. **Dynamic group membership creates unfair splits:** Standard equal splits wrongly charge **late joiners** for earlier hotel bookings or charge **early leavers** for expenses recorded after their departure.
3. **Floating-point rounding & circular debts:** Naïve float arithmetic introduces `₹0.01` rounding discrepancies, while unsimplified pairwise IOUs leave groups making unnecessary back-and-forth transfers.
4. **Lack of closed-trip transparency:** Groups lack an auditable final breakdown with category/day analytics, downloadable reports, and acknowledgement tracking once a trip concludes.

---

## 3. Proposed Solution

TripSplit solves the end-to-end group journey in one cohesive application:

1. **Create & Invite:** Organizers create a trip and share an instant invite link (`/join/[code]`) or copyable join code (`DEMO-WEST`, etc.).
2. **Plan Multi-Stop Routes & Modes:** Collaborators search locations (Nominatim), insert or reorder stops (`stops`), pick leg-by-leg travel modes (`Car`, `Bus`, `Train`, `Flight`, `Bike`, `Walk`), view live OSRM road distances/durations for automated modes, and inspect the interactive Leaflet + OpenStreetMap map.
3. **Log Expenses with Time-Window Eligibility:** Every expense stores amounts in integer minor units (**paise** / cents) and automatically filters eligible participants using the half-open membership interval `[joinedAt, leftAt)`. Both **Equal** and **Exact** splits are supported, alongside **Fixed** vs **Regular** expense types.
4. **Track Live Balances & Settle Optimally:** Live balances prove the **Global Net Invariant (`Paid − Consumed = 0`)**. Closing a trip locks expenses and computes minimized peer-to-peer transfers using **Exact Bitmask Dynamic Programming** (`exact_bitmask_dp` for `n ≤ 14` non-zero balances) or deterministic greedy matching (`greedy_fallback` for `n > 14`), paired with Recharts visual reports, CSV download, and print-ready PDF export.

---

## 4. Main Features

- **Authentication & Role Management:** Supabase email/password signup/login, safe open-redirect-guarded `?next=` invite onboarding (`/join/[code]` → `/login` → `/auth/callback`), Next.js 16 session refresh (`src/proxy.ts`), trip admin promotion/demotion with sole-admin lockout protection, and member lifecycle tracking (`joined_at`, `left_at`).
- **Interactive Route Workspace (`/trips/[tripId]/itinerary`):**
  - Add, insert between existing stops, edit metadata/notes/timing, reorder, or delete stops.
  - Automated OSRM road routing & polyline geometry for `Car`, `Bike`, and `Walk`; manual planning mode with dashed direct great-circle connectors for `Bus`, `Train`, and `Flight`.
  - Pure Leaflet + OpenStreetMap client map (`TripMapClient.tsx`) and offline-safe **Places & Local Food** discovery tips per stop (`stop-suggestions.ts`).
- **Expense Ledger & Eligibility (`/trips/[tripId]/expenses`):**
  - Equal & Exact splitting with deterministic remainder distribution.
  - Late-joiner exclusion & early-leaver exclusion via `[joinedAt, leftAt)` interval evaluation (`participant-eligibility.ts`).
  - Search, category pills (`Stay`, `Food`, `Transport`, `Activities`, `Shopping`, `Other`), payer, type, and date filters.
- **Live Balances Dashboard (`/trips/[tripId]/balances`):**
  - Per-member Paid, Consumed, and Net Financial Position with expandable itemized breakdowns (`MemberBreakdownModal.tsx`).
  - Historical `"Balance as of"` timestamp inspection and interactive Recharts charts.
- **Optimized Settlement & Final Report (`/trips/[tripId]/settlement`, `/final-report`):**
  - Minimum-transfer debt simplification (`exact_bitmask_dp` / `greedy_fallback`).
  - Trip close/reopen lifecycle (`close_trip_and_save_settlement`, `reopen_trip`) and per-transfer status tracking (`pending`, `paid_marked`, `confirmed`) stored in `settlement_transactions` and `settlement_events`.
  - Category share donut, category bar, day-wise spending trend, paid-vs-consumed chart, **CSV export**, and print-ready **PDF report**.
- **Interactive Evaluator Demo (`/trips/demo/itinerary`):**
  - Immediately accessible without authentication across all four tabs (**Itinerary**, **Expenses**, **Balances**, **Settlement & Report**), pre-populated with a multi-stop Rajasthan itinerary and 4-member late-joiner expense scenario.

---

## 5. Unique Technical Innovations

1. **Exact Integer-Paise Financial Engine:** All currency parsing, splitting, balance aggregation, and settlement matching run exclusively on integer minor units (`amountMinor`), guaranteeing zero IEEE-754 floating-point drift and strict conservation of money (`sum(splits) === amountMinor` and `sum(netBalances) === 0`).
2. **Chronological Half-Open Eligibility (`[joinedAt, leftAt)`):** Late joiners and early leavers are isolated deterministically from expenses outside their active window, while admin historical overrides remain explicitly tracked (`is_explicit_override`).
3. **Optimal Settlement via Bitmask Dynamic Programming:** Finds the maximum number of disjoint zero-sum subsets $k$ among $n$ non-zero balances ($n \le 14$), reducing required bank/UPI transfers to the global mathematical minimum $n - k$.
4. **Mode-Aware Multi-Leg Routing:** Combines automated OSRM distance/time calculation for drivable/cyclable/walkable legs with honest manual-planning mode for `Bus`, `Train`, and `Flight` legs so road metrics are never misleadingly padded.
5. **Optimistic Concurrency & Atomic PostgreSQL RPCs:** Itinerary reorders (`save_trip_itinerary`), expense writes (`create_expense_with_splits`, `update_expense_with_splits`), and trip closing (`close_trip_and_save_settlement`) execute atomically inside PostgreSQL transactions guarded by integer `version` checks and Row-Level Security.

For a deeper engineering analysis, see [docs/TECHNICAL_INNOVATION.md](docs/TECHNICAL_INNOVATION.md).

---

## 6. Technology Stack

| Layer | Technologies Used |
|---|---|
| **Framework & Language** | Next.js `16.5.1` (App Router, Turbopack, `cacheComponents`, `partialPrefetching`), React `19.3.1`, TypeScript `5` |
| **Styling & UI** | Tailwind CSS `4`, Lucide React icons, Sonner toast notifications |
| **Charts & Maps** | Recharts `3.11.3`, Leaflet `1.9.4` + OpenStreetMap tiles, OSRM routing API, Nominatim geocoding |
| **Validation & Forms** | Zod `4.3.6`, React Hook Form `7.72.1`, `@hookform/resolvers` |
| **Backend & Database** | Supabase PostgreSQL (`001`–`008` SQL migrations), Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`), Supabase Realtime (`postgres_changes`) |
| **Testing & Tooling** | Vitest `3.2.4` (unit, property-invariant & journey E2E tests), ESLint `9`, TypeScript `tsc --noEmit` |

---

## 7. System Architecture

```
Browser (Next.js App Router Client & Server Components)
  ├── Demo Mode (/trips/demo/*) ──► Deterministic TS Engines + In-Memory Demo State
  ├── Authenticated App (/dashboard, /trips/[id]/*)
  │     ├── Auth Session Refresh ──► src/proxy.ts (Supabase SSR cookies)
  │     ├── Realtime Updates ──────► useTripRealtime.ts (8 Postgres tables, 250ms debounce)
  │     ├── Next.js API Routes ────► /api/geocode (Nominatim), /api/route (OSRM), /api/health
  │     └── Database & RPCs ───────► Supabase PostgreSQL (RLS + SECURITY DEFINER RPCs)
```

Detailed Mermaid diagrams are maintained in [`docs/diagrams/`](docs/diagrams/):
- [`system_architecture.mmd`](docs/diagrams/system_architecture.mmd)
- [`database_er.mmd`](docs/diagrams/database_er.mmd)
- [`expense_workflow.mmd`](docs/diagrams/expense_workflow.mmd)
- [`settlement_workflow.mmd`](docs/diagrams/settlement_workflow.mmd)
- [`realtime_collaboration.mmd`](docs/diagrams/realtime_collaboration.mmd)

---

## 8. Database Architecture

TripSplit uses **8 versioned SQL migrations** under [`supabase/migrations/`](supabase/migrations/):

| Migration | Purpose |
|---|---|
| `001_initial_schema.sql` | Core tables (`trips`, `trip_members`, `stops`, `route_legs`), helper predicates (`is_trip_member`, `is_trip_admin`), RLS policies, Realtime publication |
| `002_expenses_and_members.sql` | `expenses`, `expense_splits`, RLS policies, atomic RPCs (`create_expense_with_splits`, `update_expense_with_splits`) |
| `003_join_trip_rpc.sql` | Invite code joining via `join_trip_by_code` (`SECURITY DEFINER`) |
| `004_balance_indexes_and_rpc.sql` | Balance query index & server-side `get_trip_member_balances` RPC |
| `005_trip_settlement.sql` | `settlement_plans`, `settlement_transactions`, `settlement_events`, `close_trip_and_save_settlement`, `reopen_trip`, `update_settlement_transaction_status` |
| `006_itinerary_atomic_rpc.sql` | Atomic stop/leg save & optimistic locking (`save_trip_itinerary`) |
| `007_grant_permissions.sql` | Explicit `GRANT` privileges for `authenticated` and `anon` roles across tables, sequences, and RPCs |
| `008_fix_create_expense_rpc.sql` | Resolves PL/pgSQL variable naming ambiguity (`v_trip_id`) inside expense creation/update RPCs |

---

## 9. Installation & Development Setup

### Prerequisites
- **Node.js** `20+` (verified with Node `24`) and **npm**
- A **Supabase** project (only needed for full multi-user persistence; demo routes work without DB credentials)

### Steps
1. **Clone the repository:**
   ```bash
   git clone https://github.com/yash6383/TripSplit_GDG.git
   cd TripSplit_GDG
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```
   > Never commit `.env.local` or secret keys. `.gitignore` excludes `.env*` files.
4. **Apply database migrations:**
   Run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) through [`008_fix_create_expense_rpc.sql`](supabase/migrations/008_fix_create_expense_rpc.sql) in order inside your Supabase SQL Editor.

See [`docs/GETTING_STARTED.md`](docs/GETTING_STARTED.md) for a complete walkthrough.

---

## 10. Running & Testing the Application

| Task | Command |
|---|---|
| **Start development server** | `npm run dev` |
| **Run production build** | `npm run build` |
| **Start production server** | `npm run start` |
| **Run automated test suite** | `npm test` (`vitest run`) |
| **Run ESLint** | `npm run lint` |
| **Run TypeScript check** | `npx tsc --noEmit` |

### Latest Verified Test Coverage (`npm test`)
- **8 test files passed (8/8), 58 tests passed (58/58)**:
  - `src/lib/maps/routing.test.ts` (4 tests)
  - `src/lib/itinerary/itinerary.test.ts` (5 tests)
  - `src/lib/expenses/expense-engine.test.ts` (14 tests)
  - `src/lib/balances/balance-calculator.test.ts` (13 tests)
  - `src/lib/settlement/settlement-engine.test.ts` (9 tests)
  - `tests/unit/edge-cases.test.ts` (11 tests covering Section 5 edge cases, open-redirect safety, sole-admin guard, stop discovery & override authorization)
  - `tests/unit/financial-invariants.test.ts` (1 randomized invariant test)
  - `tests/e2e/rajasthan-journey.test.ts` (1 full multi-phase E2E journey test)

---

## 11. Production Deployment

TripSplit is **live on Vercel** and backed by **Supabase**:

- **Production URL:** [https://trip-split-gdg.vercel.app](https://trip-split-gdg.vercel.app)
- **Health Check:** [https://trip-split-gdg.vercel.app/api/health](https://trip-split-gdg.vercel.app/api/health) (`{"status":"ok","supabaseConfigured":true}`)
- **Interactive Demo:** [https://trip-split-gdg.vercel.app/trips/demo/itinerary](https://trip-split-gdg.vercel.app/trips/demo/itinerary)

To deploy your own instance:
1. Import `yash6383/TripSplit_GDG` at [vercel.com/new](https://vercel.com/new).
2. Configure the exact environment variables from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_APP_URL`).
3. Add `<your-vercel-url>/auth/callback` to **Supabase → Authentication → URL Configuration → Redirect URLs**.

---

## 12. Screenshots

Real screenshots captured from the running Next.js production build are stored in [`submission/screenshots/`](submission/screenshots/) and cataloged in [`docs/SCREENSHOT_INDEX.md`](docs/SCREENSHOT_INDEX.md):

| View | Preview |
|---|---|
| **Landing Page** | ![Landing Page](submission/screenshots/01_landing.png) |
| **Interactive Multi-Stop Itinerary & Map** | ![Itinerary & Map](submission/screenshots/03_demo_itinerary_map.png) |
| **Shared Expenses & Late-Joiner Splits** | ![Expenses Workspace](submission/screenshots/04_demo_expenses.png) |
| **Live Balances & Net Financial Position** | ![Balances Workspace](submission/screenshots/05_demo_balances.png) |
| **Optimized Settlement & Category Reports** | ![Settlement & Report](submission/screenshots/06_demo_settlement_report.png) |

---

## 13. Developer Information

- **Author:** `yash6383` ([github.com/yash6383/TripSplit_GDG](https://github.com/yash6383/TripSplit_GDG)) — *Solo Participant Entry*
- **Event:** GDG IIT Patna × Hack2Skill Hackathon (`PromptWars`)

---

## 14. Current Limitations & Future Scope

### Current Limitations
- Public **Nominatim** and **OSRM** endpoints are rate-limited third-party services; commercial high-volume traffic would require dedicated Mapbox/OSRM hosting.
- `Bus`, `Train`, and `Flight` legs operate in intentional **manual planning mode** without live transit/airline schedule lookups.
- Settlement transfers record member-to-member acknowledgements (`pending` → `PAID` → `CONFIRMED`) rather than executing real UPI or bank transfers.
- All expenses within a single trip share one currency (`trips.currency`) without automatic multi-currency FX conversion.
- Per-stop places/food suggestions currently use a curated deterministic dictionary + fallback rules (`stop-suggestions.ts`) rather than live external tourism/LLM APIs.

### Future Scope
- Live POI/LLM travel recommendations and weather forecasts alongside the current deterministic stop guides.
- Receipt OCR upload with automatic line-item parsing and multi-currency FX support.
- UPI deep-link generation (`upi://pay?...`) directly from settlement cards.
- Live transit/flight timetable integration for non-road route legs.
