# TripSplit Phase 6 — Test Plan

## Strategy
- **Unit & Invariant Tests (`tests/unit/`, `src/**/*.test.ts`):** Vitest (`npm test`) using pure deterministic integer minor-unit engines and property/randomized invariant checks.
- **Integration & E2E Workflow Tests (`tests/e2e/`, `tests/integration/`):** Full 30-step **Rajasthan Trip** end-to-end simulation across all engines (Trip -> Members -> Stops -> Legs -> Expenses -> Late Joiner -> Early Leaver -> Live Balances -> Exact Settlement -> Validation -> CSV Export) plus all 10 Section 5 hackathon edge cases.
- **Live Server & API Verification:** HTTP probing of `/`, `/dashboard`, `/trips/demo/itinerary`, `/api/health`, `/api/geocode`, `/api/route`, `/trips/[id]/expenses`, `/trips/[id]/balances`, `/trips/[id]/settlement`, `/trips/[id]/final-report`.
- **Live Supabase DB / Multi-Session E2E:** Marked `BLOCKED` until `.env.local` is populated with live Supabase credentials and migrations `001`–`006` are applied.

## Test Matrix

| Test ID | Requirement | Scenario | Relevant Module |
| --- | --- | --- | --- |
| `E2E-01` | Complete Rajasthan Trip | 4 users (Aman, Riya, Karan, Neha Day 4), Delhi→Jaipur→Ajmer→Pushkar→Udaipur, Hotel ₹9,000, Dinner ₹2,400, Scooter ₹1,200, Final Settlement & CSV | `tests/e2e/rajasthan-journey.test.ts` |
| `EDGE-01..10` | All 10 Hackathon Edge Cases | Late joiner, early leaver, partial split, payer participation, uneven rounding, circular debts, concurrent version conflict, middle stop insertion, travel mode change, duplicate split/member guards | `tests/unit/edge-cases.test.ts` |
| `INV-01..10` | Financial Invariants & Property Tests | 50 randomized multi-member trips verifying `sum(splits) = total`, `sum(paid) = sum(consumed) = total`, `sum(net) = 0`, `sum(transfers) = sum(credits)`, post-settlement `0` | `tests/unit/financial-invariants.test.ts` |
