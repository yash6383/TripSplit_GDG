# TripSplit Phase 7 — Accessibility Report

- **Semantic HTML & ARIA:** All navigation landmarks use `<nav aria-label="...">`, modals use `role="dialog" aria-modal="true"`, alerts use `role="alert"`, and active workspace tabs set `aria-current="page"`.
- **Non-Color Indicators:** Balance and settlement statuses (`OWED`, `OWES`, `SETTLED`, `PENDING`, `PAID`, `CONFIRMED`, `DISPUTED`, `Joined later`, `Left`) always pair color with explicit text labels and Lucide icons.
- **Reduced Motion:** Added `@media (prefers-reduced-motion: reduce)` in `src/app/globals.css`.
- **Print Accessibility:** Added `@media print` rules and `print:hidden` on interactive workspace chrome for clean Print-to-PDF reports.
