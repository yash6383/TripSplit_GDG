# TripSplit — Project Submission Description (Hack2Skill / Devfolio)

## Tagline
**Plan Together. Travel Together. Split Fairly.**

## Short Pitch (100 Words)
Group trips constantly evolve: friends insert new stops mid-journey, mix road drives with trains and flights, join halfway through, or leave early. Existing tools disconnect route planning from expense tracking — wrongly charging late joiners for earlier bookings and leaving everyone untangling messy pairwise debts. **TripSplit** unifies collaborative multi-stop itinerary planning with chronological, integer-paise expense splitting, Supabase Realtime sync, Exact Bitmask DP debt simplification (`exact_bitmask_dp`), and downloadable CSV/PDF trip reports — plus a zero-signup interactive evaluator demo showcasing live maps, late-joiner handling, and instant settlements.

## Core Capabilities
- **Collaborative Multi-Stop Route Planner:** Search stops with Nominatim, insert stops anywhere between existing destinations, reorder steps, switch transport modes (`Car`, `Bus`, `Train`, `Flight`, `Bike`, `Walk`), and visualize live OSRM road geometry alongside dashed manual transit legs on OpenStreetMap/Leaflet.
- **Chronological Expense Eligibility (`[joinedAt, leftAt)`):** Late joiners and early leavers are automatically scoped to expenses inside their active trip timestamps, while fixed pre-bookings and admin historical overrides remain explicitly tracked.
- **Integer-Paise Financial Correctness:** Every rupee/dollar parses into integer minor units with deterministic remainder allocation so split totals match every bill and net balances always satisfy `Total Paid − Total Consumed = 0`.
- **Optimal Settlement & Analytics:** Minimizes transfers using **Exact Bitmask Dynamic Programming** for up to 14 non-zero accounts (with transparent greedy fallback above 14), tracks payment confirmations (`pending` → `paid_marked` → `confirmed`), renders Recharts category & daily analytics, and exports CSV & print-ready PDF reports.
- **Database Security & Optimistic Concurrency:** Built on Next.js 16 + Supabase PostgreSQL with strict Row-Level Security (`is_trip_member`, `is_trip_admin`), atomic RPCs across 8 versioned SQL migrations, and integer `version` locking.

## Links
- **GitHub Repository:** `https://github.com/yash6383/TripSplit_GDG`
- **Live Demo URL:** `https://trip-split-gdg.vercel.app`
- **Instant Evaluator Demo Route:** `https://trip-split-gdg.vercel.app/trips/demo/itinerary` *(explorable across Itinerary, Expenses, Balances, and Settlement & Report with no login required)*
- **Demo Video Link:** `[Insert 2-minute YouTube/Loom/Drive link after recording]`
