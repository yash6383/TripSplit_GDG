# TripSplit — Technical Documentation

---

## 1. Architecture Overview

TripSplit is built on **Next.js `16.5.1`** (App Router with `cacheComponents: true` and `partialPrefetching: true`) and **React `19.3.1`**, backed by **Supabase** (PostgreSQL + Auth + Realtime).

### Key Runtime Layers

1. **Routing & Request Proxy (`src/proxy.ts`)**
   - Uses `@supabase/ssr` (`createServerClient`) in `src/proxy.ts` to refresh Supabase authentication cookies across page requests (matcher excludes `_next/static`, `_next/image`, `favicon.ico`, and static image extensions).
   - Gracefully bypasses cookie refresh when Supabase environment variables are absent, allowing `/trips/demo/*` evaluation without credentials.
2. **Pages & Dynamic Workspaces (`src/app/`)**
   - Public routes: `/`, `/login`, `/signup`, `/auth/callback`, `/api/health`.
   - Protected collaborator routes: `/dashboard`, `/trips`, `/join/[code]`, `/trips/[tripId]/itinerary`, `/expenses`, `/balances`, `/settlement`, `/final-report`.
   - Each `/trips/[tripId]/*` page wraps `useParams()` client workspaces inside `<Suspense>` to comply with Next.js 16 partial prerendering constraints, and branches cleanly when `tripId === "demo"` to serve `DEMO_TRIP`, `DEMO_MEMBERS`, `DEMO_STOPS`, `DEMO_LEGS`, and `DEMO_EXPENSES`.
3. **Server API Routes (`src/app/api/`)**
   - `GET /api/health` (`src/app/api/health/route.ts`): Returns JSON status (`status: "ok"`, `app: "TripSplit"`, `supabaseConfigured`, `timestamp`).
   - `GET /api/geocode?q=...` (`src/app/api/geocode/route.ts`): Validates `q.length >= 2` and queries Nominatim (`src/lib/maps/geocoding.ts` + `src/lib/maps/providers/nominatim.ts`), returning normalized coordinates or HTTP `502` on upstream outage.
   - `POST /api/route` (`src/app/api/route/route.ts`): Validates coordinates and `transportMode` via Zod (`src/lib/validations/itinerary.ts`), delegating to `calculateRouteLeg` (`src/lib/maps/routing.ts` + `src/lib/maps/providers/osrm.ts`).
4. **Domain Engines (`src/lib/`)**
   - `itinerary/`: `itinerary-logic.ts`, `trip-service.ts`
   - `maps/`: `geocoding.ts`, `routing.ts`, `map-utils.ts`
   - `expenses/`: `money.ts`, `split-calculator.ts`, `participant-eligibility.ts`, `expense-validation.ts`, `expense-service.ts`
   - `balances/`: `balance-calculator.ts`, `balance-validation.ts`, `balance-service.ts`, `balance-format.ts`
   - `settlement/`: `settlement-engine.ts`, `settlement-validation.ts`, `analytics-engine.ts`, `export-report.ts`, `settlement-service.ts`

---

## 2. Database Schema & Atomic RPCs (`supabase/migrations/`)

### Tables

| Table | Primary Key | Key Columns | Purpose |
|---|---|---|---|
| `trips` | `id` (`uuid`) | `name`, `origin`, `destination`, `start_date`, `end_date`, `currency`, `join_code` (unique), `created_by`, `status` (`active`/`closed`), `version`, `closed_at`, `closed_by` | Trip metadata, invite code, lifecycle lock & optimistic version |
| `trip_members` | `id` (`uuid`) | `trip_id`, `user_id`, `display_name`, `email`, `role` (`admin`/`member`), `joined_at`, `left_at`, `status` (`active`/`left`) | Membership lifecycle timestamps (`[joined_at, left_at)`) |
| `stops` | `id` (`uuid`) | `trip_id`, `name`, `address`, `latitude`, `longitude`, `stop_order`, `arrival_at`, `departure_at`, `duration_minutes`, `notes`, `created_by` | Ordered stops along the itinerary |
| `route_legs` | `id` (`uuid`) | `trip_id`, `from_stop_id`, `to_stop_id`, `transport_mode`, `distance_meters`, `duration_seconds`, `geometry`, `routing_provider`, `route_status` | Consecutive leg mode & cached route geometry |
| `expenses` | `id` (`uuid`) | `trip_id`, `title`, `description`, `amount_minor` (`bigint`), `category`, `expense_date`, `paid_by_member_id`, `split_type`, `expense_type`, `created_by`, `version` | Shared expenses in integer minor units (paise) |
| `expense_splits` | `id` (`uuid`) | `expense_id`, `member_id`, `share_minor` (`bigint`), `is_explicit_override` | Immutable exact/equal per-member share allocations |
| `settlement_plans` | `id` (`uuid`) | `trip_id`, `algorithm_name`, `algorithm_version`, `is_optimal`, `transaction_count`, `total_amount_minor`, `status`, `generated_by` | Closed-trip settlement header record |
| `settlement_transactions` | `id` (`uuid`) | `settlement_plan_id`, `trip_id`, `payer_member_id`, `receiver_member_id`, `amount_minor`, `status`, `confirmed_at` | Minimal peer-to-peer payment instructions |
| `settlement_events` | `id` (`uuid`) | `transaction_id`, `actor_user_id`, `previous_status`, `new_status`, `note` | Audit log for settlement state transitions |

### Security & RPC Functions

- **RLS Predicates (`001_initial_schema.sql`):** `is_trip_member(p_trip_id)` and `is_trip_admin(p_trip_id)` ensure users only read/mutate trips they belong to.
- **`join_trip_by_code(p_join_code, p_display_name)` (`003`):** Safely looks up a trip by code without exposing `trips` globally before joining.
- **`save_trip_itinerary(p_trip_id, p_expected_version, p_stops, p_legs)` (`006`):** Replaces stops & legs inside one transaction, enforcing `trips.version = p_expected_version` and incrementing `version`.
- **`create_expense_with_splits` / `update_expense_with_splits` (`002` + `008`):** Inserts or updates an expense and its `expense_splits` atomically, verifying `SUM(share_minor) = amount_minor` and incrementing `expenses.version` on edit.
- **`get_trip_member_balances(p_trip_id, p_as_of)` (`004`):** SQL aggregation cross-check for paid vs consumed vs net minor units.
- **`close_trip_and_save_settlement` / `reopen_trip` / `update_settlement_transaction_status` (`005`):** Transitions `trips.status` between `active` and `closed`, persists `settlement_plans` + `settlement_transactions`, and logs status changes (`pending` → `paid_marked` → `confirmed`) in `settlement_events`.
- **`007_grant_permissions.sql`:** Explicit `GRANT`s on schema, tables, sequences, and RPC functions for `authenticated` and `anon`.

---

## 3. Core Algorithms & Design Patterns

### A. Route & Mode Reconciliation (`src/lib/itinerary/itinerary-logic.ts`, `src/lib/maps/`)
- Consecutive stops $(S_i, S_{i+1})$ map to leg $L_i$ keyed by ordered index; `reconcileRouteLegs` preserves existing leg transport modes/geometry when adjacent stop pairs remain unchanged after edits.
- `isAutomatedRoutingMode` returns `true` for `car`, `bike`, and `walking` (routed via OSRM) and `false` for `bus`, `train`, and `flight` (rendered as manual-planning dashed great-circle polylines in `TripMapClient.tsx` using pure Leaflet inside `useRef`/`useEffect` with `map.remove()` cleanup for React 19 StrictMode compatibility).

### B. Chronological Eligibility & Splitting (`src/lib/expenses/`)
- `isMemberEligibleAt(member, expenseDateIso)` checks the half-open interval `[joinedAt, leftAt)`:
  - `expenseMs < joinedMs` → `{ eligible: false, reason: "joined_later" }`
  - `leftAt && expenseMs >= leftMs` → `{ eligible: false, reason: "left_earlier" }`
  - Otherwise `{ eligible: true, reason: "active" }`
- `calculateEqualSplits(totalMinor, participantIds)` sorts participants deterministically, divides `Math.floor(totalMinor / count)`, and distributes `totalMinor % count` (`+1` minor unit each) across the leading sorted IDs.

### C. Balance Engine (`src/lib/balances/balance-calculator.ts`)
- Filters expenses `<= asOfIso` (when supplied), accumulates `totalPaidMinor` per payer and `totalConsumedMinor` per split allocation, computes `netBalanceMinor = totalPaidMinor - totalConsumedMinor`, and exposes `globalInvariantDeltaMinor` (`sum(paid) - sum(consumed)`, enforced `0`).

### D. Optimal Settlement Solver (`src/lib/settlement/settlement-engine.ts`)
- Extracts sorted non-zero `SignedAccount` items and verifies `sum(balanceMinor) === 0`.
- For `nonZero.length <= 14` (`EXACT_DP_MAX_NON_ZERO = 14`), `solveExactBitmaskDp` computes prefix subset sums across bitmasks $1..(2^n - 1)$, anchors transitions on each mask's lowest set bit (`lsb = mask & -mask`) to find the maximum number of disjoint zero-sum subsets $k$, and runs greedy matching within each minimal zero-sum component — yielding the provably minimum $n - k$ transfers (`algorithmName: "exact_bitmask_dp"`, `isOptimal: true`).
- For `nonZero.length > 14`, falls back to `settleGroupGreedily` (`algorithmName: "greedy_fallback"`, `isOptimal: false`).

---

## 4. Realtime Synchronization (`src/hooks/useTripRealtime.ts`)

Subscribes to a single Supabase Realtime channel (`trip-itinerary-${tripId}`) listening to `postgres_changes` across 8 tables (`stops`, `route_legs`, `trip_members`, `trips`, `expenses`, `expense_splits`, `settlement_plans`, `settlement_transactions`) and debounces remote change callbacks by `250ms` to coalesce multi-row RPC commits into one UI refresh. Disabled when `isDemoMode` is `true`.

---

## 5. Security Configuration (`next.config.ts`)

`next.config.ts` injects security headers across all routes:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
