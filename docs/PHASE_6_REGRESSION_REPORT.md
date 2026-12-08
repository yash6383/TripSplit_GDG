# TripSplit Phase 6 — Regression Report

## Bugs Discovered & Fixed

### 1. P2 — Add Stop Notes Input Blocked by `editNotes` State
- **Original Issue:** In `src/components/itinerary/ItineraryWorkspace.tsx`, the Add Stop notes input used `value={editNotes ? "" : stopNotes}`, which prevented typing notes after editing any stop with notes.
- **Root Cause:** Unrelated `editNotes` state leaked into the Add Stop controlled input.
- **Fix Applied:** Changed to `value={stopNotes}`.
- **Files Changed:** `src/components/itinerary/ItineraryWorkspace.tsx`
- **Regression Result:** `npm test` (54/54), `npm run lint`, `tsc --noEmit`, `npm run build` — **PASSED**.

### 2. P2 — Stale Closure on Concurrent Transport Mode Changes
- **Original Issue:** `handleChangeTransportMode` in `ItineraryWorkspace.tsx` mapped over `legs` closure after `await calculateLegRoute(...)`.
- **Root Cause:** Concurrent mode updates could overwrite an earlier leg's updated state.
- **Fix Applied:** Switched to `legsRef.current.map(...)`.
- **Files Changed:** `src/components/itinerary/ItineraryWorkspace.tsx`
- **Regression Result:** `npm test` (54/54), `npm run lint`, `tsc --noEmit`, `npm run build` — **PASSED**.

### 3. P1 — Non-Atomic Itinerary Save Across 4 REST Calls
- **Original Issue:** `saveStopsAndLegsInSupabase` executed 4 separate delete/insert REST calls.
- **Root Cause:** Lack of a single transactional RPC for `stops` + `route_legs`.
- **Fix Applied:** Added `supabase/migrations/006_itinerary_atomic_rpc.sql` (`save_trip_itinerary` RPC with `FOR UPDATE` version lock) and updated `src/lib/itinerary/trip-service.ts` to call it.
- **Regression Result:** `npm run lint`, `tsc --noEmit`, `npm run build` — **PASSED** (live DB execution `BLOCKED` pending `.env.local`).

### 4. P2 — Missing Global App Router Error Boundary
- **Original Issue:** No `src/app/error.tsx` boundary existed for unexpected client runtime errors.
- **Fix Applied:** Added `src/app/error.tsx` with `Try Again` (`reset()`) and `Dashboard` recovery links.
- **Regression Result:** `npm run build` (18/18 pages) — **PASSED**.
