# TripSplit Phase 7 — Performance Report

- **Code Splitting & SSR Safety:** `TripMap` dynamically imports `TripMapClient` via `next/dynamic(..., { ssr: false })` with a skeleton fallback so Leaflet is never bundled into SSR or initial server HTML.
- **Recharts Stability:** `BalanceCharts` and `SettlementCharts` wrap `ResponsiveContainer` in `min-w-0` containers with explicit `height={240}` to eliminate layout thrashing.
- **Geocoding Rate-Limit Protection:** `LocationSearch` submits only on explicit user submit and uses a 15-minute server-side cache in `/api/geocode`.
- **Deduplicated UI Chrome:** Extracted `TripWorkspaceNav` to replace 4 duplicated header implementations across `Itinerary`, `Expenses`, `Balances`, and `Settlement`.
