# TripSplit — Screenshot Index

All screenshots below were captured directly from the compiled production server (`next start -p 3001`) using headless Chromium CDP on **2026-12-08**.

| # | File | Route | Viewport | Scroll Check | Key Verified UI Elements |
|---|---|---|---|---|---|
| 1 | [`01_landing.png`](../submission/screenshots/01_landing.png) | `/` | `1440×900` | `scrollWidth: 1425` | Hero banner ("Plan Together. Travel Together. Split Fairly."), primary CTAs, 4-stage workflow overview |
| 2 | [`02_login.png`](../submission/screenshots/02_login.png) | `/login` | `1440×900` | `scrollWidth: 1440` | Supabase Auth login card, Signup link, `Try Interactive Demo Itinerary` shortcut |
| 3 | [`03_demo_itinerary_map.png`](../submission/screenshots/03_demo_itinerary_map.png) | `/trips/demo/itinerary` | `1440×900` | `scrollWidth: 1425`, `leaflet: 1` | 6-stop Rajasthan Heritage Demo, `458.0 km · 5 hr 39 min`, `Car` OSRM road route vs `Bus` manual leg, full Leaflet OpenStreetMap route geometry |
| 4 | [`04_demo_expenses.png`](../submission/screenshots/04_demo_expenses.png) | `/trips/demo/expenses` | `1440×900` | `scrollWidth: 1425` | ₹12,600.00 total across 3 expenses, Day 4 late joiner Neha (`13/12/2026`), Day 4 scooter split (`₹300 × 4`) vs Day 2 dinner (`₹800 × 3`), filters & member panel |
| 5 | [`05_demo_balances.png`](../submission/screenshots/05_demo_balances.png) | `/trips/demo/balances` | `1440×900` | `scrollWidth: 1425`, `svgs: 4` | `Global Net Invariant: ₹0.00`, Recharts `Paid vs. Consumed by Member` and `Net Financial Position` charts |
| 6 | [`06_demo_settlement_report.png`](../submission/screenshots/06_demo_settlement_report.png) | `/trips/demo/settlement` | `1440×900` | `scrollWidth: 1425`, `svgs: 9` | `Optimal (exact_bitmask_dp)` transfers (`Karan → Aman ₹2,900`, `Riya → Aman ₹1,700`, `Neha → Aman ₹300`), `Category Share` & `Spending by Category` charts, CSV & PDF actions |
| 7 | [`07_mobile_itinerary.png`](../submission/screenshots/07_mobile_itinerary.png) | `/trips/demo/itinerary` | `390×844` (2× DPR) | `scrollWidth: 390` (`0px` overflow) | Mobile tab navigation, `Itinerary (6)` / `Interactive Map` toggle, clean responsive stop & mode cards |
| 8 | [`08_mobile_settlement.png`](../submission/screenshots/08_mobile_settlement.png) | `/trips/demo/settlement` | `390×844` (2× DPR) | `scrollWidth: 390` (`0px` overflow) | Mobile stacked KPI cards, CSV/PDF triggers, horizontally scrollable tab bar |
