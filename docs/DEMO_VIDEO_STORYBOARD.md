# TripSplit — 2-Minute Demo Video Storyboard

Designed for recording a crisp ~120-second submission walkthrough video.

| Segment | Time | Screen / Route | Visual Focus | Spoken Narration Cue |
|---|---|---|---|---|
| **1. Hook** | 0:00 – 0:15 | `/` (Landing Page) | Hero headline + TripSplit overview | Introduce TripSplit: collaborative multi-stop route planning + chronological expense splitting built for real group travel. |
| **2. Itinerary & Modes** | 0:15 – 0:40 | `/trips/demo/itinerary` | Stop list + Leaflet map + `Car` vs `Bus` leg | Show 6 stops from New Delhi to Mumbai, live OSRM car distance (`458.0 km`), manual `Bus`/`Train`/`Flight` dashed legs, and copyable invite code (`DEMO-WEST`). |
| **3. Late-Joiner Splits** | 0:40 – 1:05 | `/trips/demo/expenses` | Members panel (`Neha Joined: 13/12/2026`) + 3 expense cards | Explain how `[joinedAt, leftAt)` protects late joiner Neha from Day 1 hotel (₹9,000) and Day 2 dinner (₹2,400) while including her on Day 4 scooter rental (₹1,200). |
| **4. Live Balances** | 1:05 – 1:25 | `/trips/demo/balances` | `Global Net Invariant: ₹0.00` + Recharts bar charts | Show integer-paise conservation (`Total Paid === Total Consumed = ₹12,600`), Paid vs Consumed graph, and `Balance as of` historical inspection. |
| **5. Optimal Settlement & Reports** | 1:25 – 1:50 | `/trips/demo/settlement` | `Optimal (exact_bitmask_dp)` transfers + Donut/Trend charts + CSV/PDF buttons | Highlight minimized settlement transfers (`Karan → Aman ₹2,900`, `Riya → Aman ₹1,700`, `Neha → Aman ₹300`), visual category analytics, and 1-click CSV/PDF export. |
| **6. Mobile & Close** | 1:50 – 2:00 | Responsive Mobile View (`390px`) / Architecture Slide | Clean mobile layout & repo link | Mention full RLS + Realtime backend, `54/54` passing Vitest checks, and invite evaluators to try the interactive demo live. |
