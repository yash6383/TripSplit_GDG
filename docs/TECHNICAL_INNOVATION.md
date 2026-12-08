# TripSplit — Technical Innovation & Engineering Deep Dive

This document explains each core technical mechanism in **TripSplit**, what real-world problem it solves, how it is implemented in the current codebase, and honestly distinguishes **implemented capabilities**, **partially implemented capabilities**, and **proposed future improvements**.

---

## Implementation Status Overview

| Capability | Classification |
|---|---|
| 1. Multi-stop collaborative trip planning & mid-route insertion | **Already Implemented** |
| 2. Different travel modes between consecutive stops | **Already Implemented** *(OSRM road + manual transit/flight)* |
| 3. Dynamic group membership (`[joinedAt, leftAt)`) | **Already Implemented** |
| 4. Flexible expense participation & historical overrides | **Already Implemented** |
| 5. Equal and exact expense allocation | **Already Implemented** |
| 6. Integer-paise financial calculations | **Already Implemented** |
| 7. Realtime balance synchronization | **Already Implemented** *(verified in code/SQL; pending multi-browser soak test)* |
| 8. Concurrent editing protection (optimistic `version` locking) | **Already Implemented** |
| 9. Circular debt simplification (`exact_bitmask_dp`) | **Already Implemented** |
| 10. Settlement transparency & export reporting | **Already Implemented** *(tracker acknowledgements; no live payment gateway)* |
| 11. Automated stop attractions, weather & food suggestions | **Proposed Future Improvement** *(only manual stop `notes` + OSRM drive time today)* |

---

## 1. Multi-Stop Collaborative Trip Planning
- **Problem It Solves:** Group trips frequently add intermediate stops mid-trip (e.g., inserting *Ajmer* between *Jaipur* and *Pushkar*) without wiping out existing leg configurations.
- **How It Works & Technical Implementation:** `insertStopAt` and `reconcileRouteLegs` in `src/lib/itinerary/itinerary-logic.ts` re-index consecutive stops and preserve `route_legs` metadata wherever an adjacent `(fromStopId, toStopId)` edge remains unchanged. Saves run inside `save_trip_itinerary` (`supabase/migrations/006_itinerary_atomic_rpc.sql`) as one atomic SQL transaction.
- **Why It Is Useful:** Collaborators never lose route selections on untouched legs when editing a single stop.
- **Current Status & Limitations:** Already implemented and verified via `itinerary.test.ts` and `rajasthan-journey.test.ts`. Geocoding depends on public Nominatim availability (`src/app/api/geocode/route.ts`).

## 2. Heterogeneous Travel Modes Between Consecutive Stops
- **Problem It Solves:** Real trips mix road vehicles with trains and flights across consecutive legs; forcing every leg through road routing creates distorted distances and broken maps.
- **How It Works & Technical Implementation:** `TransportModeSelector.tsx` exposes `car`, `bus`, `train`, `flight`, `bike`, and `walking`. `isAutomatedRoutingMode` (`src/lib/maps/map-utils.ts`) invokes OSRM (`src/app/api/route/route.ts`) for `car`, `bike`, and `walking` — drawing true road polylines — while marking `bus`, `train`, and `flight` as manual planning mode with dashed great-circle connectors in `TripMapClient.tsx`.
- **Why It Is Useful:** Keeps road distance and drive/ride KPIs honest while preserving a connected end-to-end visual route.
- **Current Status & Limitations:** Already implemented and verified (`routing.test.ts`). Live railway/bus/flight schedule APIs are a proposed future improvement.

## 3. Dynamic Group Membership (`[joinedAt, leftAt)`)
- **Problem It Solves:** Late joiners (e.g., *Neha* joining on Day 4) and early leavers must not be automatically charged for expenses outside their stay.
- **How It Works & Technical Implementation:** Every `trip_members` row carries `joined_at` and optional `left_at`. `isMemberEligibleAt` in `src/lib/expenses/participant-eligibility.ts` enforces the half-open interval `[joinedAt, leftAt)` (`joinedMs <= expenseMs && (!leftMs || expenseMs < leftMs)`).
- **Why It Is Useful:** Adding Neha on Day 4 automatically excludes her from Day 1 fixed hotel costs and Day 2 dinners while seamlessly including her from Day 4 onward.
- **Current Status & Limitations:** Already implemented and verified across `rajasthan-journey.test.ts`, `edge-cases.test.ts`, and `/trips/demo/expenses`.

## 4. Flexible Expense Participation & Admin Overrides
- **Problem It Solves:** Even among present members, not everyone joins every meal, excursion, or booking (or someone arrives early specifically for a pre-booked hotel).
- **How It Works & Technical Implementation:** `ExpenseFormModal.tsx` lets users pick any eligible subset (or mark an expense `fixed` for pre-bookings), while `checkOverrideAuthorization` (`participant-eligibility.ts`) requires `admin` role whenever regular non-fixed historical expenses override out-of-window members, tagging `is_explicit_override` in `expense_splits`.
- **Why It Is Useful:** Supports real-world exceptions without loosening auditability.
- **Current Status & Limitations:** Already implemented and verified in `expense-engine.test.ts`.

## 5. Equal & Exact Expense Allocation
- **Problem It Solves:** Friends sometimes split bills equally, and other times pay custom exact shares (e.g., separate room tiers or individual ticket prices).
- **How It Works & Technical Implementation:** `split-calculator.ts` exposes `calculateEqualSplits` and exact validation helpers ensuring exact allocations equal `amountMinor` before writing to PostgreSQL (`002_expenses_and_members.sql` + `008_fix_create_expense_rpc.sql`).
- **Why It Is Useful:** Handles both quick group bills and exact itemized bills in one unified schema.
- **Current Status & Limitations:** Already implemented and verified. Percentage and share-weight sliders are proposed future enhancements.

## 6. Integer-Paise Financial Calculations
- **Problem It Solves:** JavaScript IEEE-754 floating-point math (`0.1 + 0.2 !== 0.3`) corrupts multi-party ledgers with recurring `₹0.01` imbalances.
- **How It Works & Technical Implementation:** All amounts parse through `parseMinorUnits` (`src/lib/expenses/money.ts`) into integer paise (`amountMinor`). Remainder paise from `totalMinor % participantCount` are assigned deterministically `+1` per sorted member ID so every split strictly preserves `sum(shares) === amountMinor`.
- **Why It Is Useful:** Guarantees `Global Net Invariant = ₹0.00` across arbitrary amounts, member counts, and split combinations.
- **Current Status & Limitations:** Already implemented and property-tested (`financial-invariants.test.ts`). Multi-currency conversion within a single trip is not implemented.

## 7. Realtime Balance Synchronization
- **Problem It Solves:** Friends editing stops or logging expenses on different phones need updated splits and balances without manual refreshes.
- **How It Works & Technical Implementation:** `useTripRealtime.ts` subscribes to Supabase `postgres_changes` on 8 trip-related tables (`stops`, `route_legs`, `trip_members`, `trips`, `expenses`, `expense_splits`, `settlement_plans`, `settlement_transactions`) with a 250ms debounce.
- **Why It Is Useful:** Coalesces multi-row RPC updates (such as inserting 1 expense + 4 split rows) into a single clean workspace refresh.
- **Current Status & Limitations:** Code and SQL publications are implemented (`001`, `002`, `005`); interactive multi-browser WebSocket testing against live Supabase remains to be verified interactively by the team after Vercel deployment.

## 8. Concurrent Editing Protection
- **Problem It Solves:** Two collaborators saving itinerary reorders or editing the same expense simultaneously can silently overwrite each other's work.
- **How It Works & Technical Implementation:** Both `trips` (`save_trip_itinerary` in `006`) and `expenses` (`update_expense_with_splits` in `002`/`008`) store an integer `version` column checked via `WHERE version = p_expected_version` and incremented on commit.
- **Why It Is Useful:** Prevents silent lost updates at the PostgreSQL transaction level.
- **Current Status & Limitations:** Already implemented in SQL migrations and service calls.

## 9. Circular Debt Simplification (`exact_bitmask_dp`)
- **Problem It Solves:** Naive settlement pays every pairwise debt separately (e.g., `A → B`, `B → C`, `C → A`), causing avoidable bank/UPI transfers.
- **How It Works & Technical Implementation:** `generateSettlementPlan` (`src/lib/settlement/settlement-engine.ts`):
  - Computes net balances and verifies `sum === 0`.
  - For $n \le 14$ non-zero balances (`EXACT_DP_MAX_NON_ZERO`), `solveExactBitmaskDp` finds the maximum partition into $k$ disjoint zero-sum subsets, producing the **mathematically minimum $n - k$ transfers** (`algorithmName: "exact_bitmask_dp"`, `isOptimal: true`).
  - For $n > 14$, switches safely to `settleGroupGreedily` (`algorithmName: "greedy_fallback"`, `isOptimal: false`) to avoid $3^n$ exponential runtime.
- **Why It Is Useful:** Minimizes real-world UPI/bank transfer count cleanly with explicit honesty whenever greedy fallback is used.
- **Current Status & Limitations:** Already implemented and verified (`settlement-engine.test.ts`).

## 10. Settlement Transparency & Auditability
- **Problem It Solves:** Disputes often happen *after* a trip ends over who already paid whom and how totals were calculated.
- **How It Works & Technical Implementation:** Closing a trip (`close_trip_and_save_settlement` in `005_trip_settlement.sql`) locks new edits, persists `settlement_plans` and `settlement_transactions`, tracks status transitions (`pending` → `paid_marked` → `confirmed`) inside `settlement_events`, displays category/day Recharts analytics (`analytics-engine.ts`), and exports CSV (`buildTripReportCsv`) + print-ready PDF.
- **Why It Is Useful:** Gives every member an auditable final ledger.
- **Current Status & Limitations:** Already implemented (`SettlementWorkspace.tsx`, `SettlementCharts.tsx`). Automated UPI payment links and AI destination/food recommendations remain **Proposed Future Improvements**.
