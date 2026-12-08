# TripSplit — Live Jury Demo Script (3–5 Minutes)

This script guides presenters cleanly through **TripSplit** using either the **no-signup Interactive Demo** (`/trips/demo/itinerary`) or a pre-created live Supabase trip (`Rajasthan Trip`).

---

## Pre-Demo Checklist
- Keep two tabs open (or one clean incognito window at `/trips/demo/itinerary` so judges can test immediately without signing in).
- Verify `/api/health` returns `{"status":"ok","supabaseConfigured":true}` if using the live database flow.
- Keep `npm test` output (`8 files / 54 tests passing`) handy if technical judges ask about verification.

---

## Minute 0:00 – 0:45 | Hook & Problem Framing (Landing Page `/`)
- **Action:** Show `/` ("Plan Together. Travel Together. Split Fairly.").
- **Say:**  
  > "Group trips rarely go as first planned. Friends add stops mid-trip, switch between cars, buses, and trains, and join or leave on different days. Existing splitters don't understand itineraries or join timestamps — so late joiners accidentally get billed for Day 1 hotels, or floating-point rounding breaks balances."
- **Action:** Click **Start Planning** (or navigate directly to `/trips/demo/itinerary` to showcase zero-friction evaluator access).

---

## Minute 0:45 – 1:45 | Collaborative Multi-Stop Itinerary & Modes (`/trips/demo/itinerary`)
- **Highlight on Screen:**
  - Point to the 6 ordered stops (**New Delhi → Agra → Jaipur → Udaipur → Ahmedabad → Mumbai**) and the Leaflet OpenStreetMap route map.
  - Point to `Calc. Distance: 458.0 km` and `Est. Drive/Ride: 5 hr 39 min`.
- **Say:**  
  > "TripSplit treats consecutive route legs individually. Car, bike, and walking legs automatically compute road distance and OSRM geometry, shown as solid lines. Meanwhile, `Bus`, `Train`, and `Flight` legs switch cleanly into manual planning mode — shown as dashed lines on the map — so road distance KPIs are never falsely inflated."
- **Interactive Moment (if presenting live):**
  - Click `+ Add Stop`, show instant **Insert Position** (`After #2 Agra`) and Nominatim search, or switch a leg mode to demonstrate live recalculation and route preservation.
  - Point to the copyable join code (`DEMO-WEST` or live invite link `/join/[code]`) used for inviting members.

---

## Minute 1:45 – 2:45 | Chronological Expenses & Late Joiner Accuracy (`/trips/demo/expenses`)
- **Action:** Click the **Expenses** tab.
- **Highlight on Screen:**
  - Point to the **Trip Members (4)** panel on the right: Aman (`admin`), Riya (`member`), Karan (`member`), and **Neha (`Joined: 13/12/2026` — Day 4)**.
  - Point to **Jaipur Hotel Booking (Fixed)** (`₹9,000.00`, Day 1, 3 participants: Aman/Riya/Karan) and **Jaipur Heritage Dinner** (`₹2,400.00`, Day 2, 3 participants).
  - Point to **Udaipur Scooter Rental (Day 4)** (`₹1,200.00`, 4 participants: Aman ₹300, Riya ₹300, Karan ₹300, Neha ₹300).
- **Say:**  
  > "Because every member carries exact `joined_at` and `left_at` timestamps evaluated over a half-open `[joinedAt, leftAt)` window, Neha is never wrongly charged for Day 1 or Day 2 expenses — only expenses from Day 4 onward. All math runs in integer paise (`amountMinor`), so uneven splits like `₹100 / 3` allocate deterministically without rounding leakage."

---

## Minute 2:45 – 3:30 | Live Balances & Zero-Sum Invariant (`/trips/demo/balances`)
- **Action:** Click the **Balances** tab.
- **Highlight on Screen:**
  - Point to `Global Net Invariant (Paid - Consumed): ₹0.00`.
  - Point to the **Paid vs. Consumed by Member** and **Net Financial Position** Recharts charts.
- **Say:**  
  > "Every expense mutation broadcasts over Supabase Realtime with a 250ms debounce and optimistic `version` locking. Paid minus Consumed across all members always sums strictly to `₹0.00`, and judges can even inspect historical balances via the `Balance as of` filter."

---

## Minute 3:30 – 4:30 | Optimal Settlement, Analytics & Exports (`/trips/demo/settlement`)
- **Action:** Click the **Settlement & Report** tab.
- **Highlight on Screen:**
  - Point to the **Optimal (`exact_bitmask_dp`)** label and the 3 transfers totaling `₹4,900.00`:  
    - `Karan → Aman: ₹2,900.00`  
    - `Riya → Aman: ₹1,700.00`  
    - `Neha → Aman: ₹300.00`
  - Scroll down to show **Category Share**, **Spending by Category**, **Day-Wise Spending Trend**, and **Paid vs. Consumed Comparison**.
  - Point to **CSV** and **PDF** buttons in the header.
- **Say:**  
  > "For trips up to 14 non-zero balances, TripSplit runs Exact Bitmask Dynamic Programming to partition circular debts into maximum zero-sum subsets, guaranteeing the mathematically minimal number of transfers ($n - k$). Once an admin closes the trip, expenses lock and members track acknowledgements (`pending` → `paid_marked` → `confirmed`), or export CSV and print-ready PDF reports."

---

## Likely Judge Questions & Concise Answers
- **Q: How do you prevent concurrent edits from overwriting someone else's route change?**  
  *A: `save_trip_itinerary` and `update_expense_with_splits` check an integer `version` column atomically in PostgreSQL and reject stale writes.*
- **Q: What happens if a trip has 20+ members?**  
  *A: `exact_bitmask_dp` runs up to `n = 14` non-zero accounts; above 14, `generateSettlementPlan` automatically switches to `greedy_fallback` and marks `isOptimal: false` transparently.*
- **Q: Can this run offline / without login for evaluation?**  
  *A: Yes, `/trips/demo/itinerary`, `/expenses`, `/balances`, and `/settlement` run cleanly with zero login required.*
