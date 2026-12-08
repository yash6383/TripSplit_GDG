# TripSplit Phase 7 — Responsiveness Report

- **Mobile (`320px`, `360px`, `375px`, `390px`, `430px`):**
  - `Navbar` collapses to hamburger drawer (`md:hidden`).
  - `DashboardShell` collapses sidebar to slide-over drawer (`lg:hidden`).
  - `TripWorkspaceNav` uses flex-wrap header actions + horizontally scrollable tab strip (`overflow-x-auto`) across `Itinerary`, `Expenses`, `Balances`, and `Settlement & Report`.
  - `ItineraryWorkspace` provides a 2-column mobile view switcher (`Itinerary` vs `Interactive Map`).
  - Tables (`SettlementWorkspace` per-person comparison) use `overflow-x-auto` to prevent page-level horizontal overflow.
- **Tablet (`768px`, `1024px`) & Desktop (`1280px`, `1440px`, `1920px`):**
  - Multi-column responsive grids (`sm:grid-cols-2`, `lg:grid-cols-3`, `lg:grid-cols-4`, `lg:grid-cols-12`) and sticky Leaflet map (`lg:h-[calc(100vh-8rem)]`).
