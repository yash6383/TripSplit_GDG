# TripSplit Phase 7 — UI/UX Audit

**Audit Date:** 2026-12-08  
**Scope:** Landing Page, Auth, Dashboard, Itinerary, Expenses, Live Balances, Settlement & Final Report.

## Issues Identified

| ID | Severity | Area | Finding | Fix Plan |
| --- | --- | --- | --- | --- |
| `UI-01` | **P1** | Dashboard (`DashboardShell`) | Signed-in users had no **Sign Out** button in the header/sidebar | Add `Sign Out` action using `supabase.auth.signOut()` + Sign In link when signed out |
| `UI-02` | **P1** | Trip Workspace Navigation | `Itinerary`, `Expenses`, `Balances`, and `Settlement` each used ad-hoc header buttons with no active tab state or mobile tab strip | Create shared `TripWorkspaceNav` with active tab highlighting and mobile scrollable tabs |
| `UI-03` | **P2** | Expense Dashboard (`ExpenseWorkspace`) | Missing current user's personal `Paid`, `Allocated`, and `Net Balance` summary cards | Derive via Phase 4 `calculateTripBalances` (no duplicated math) |
| `UI-04` | **P2** | Settlement Dashboard (`SettlementWorkspace`) | Missing visual settlement completion progress bar | Add progress indicator (`confirmed / total` transfers) |
| `UI-05` | **P2** | Landing Page (`src/app/page.tsx`) | Missing dedicated "How It Works" flow and updated hero copy | Refine hero ("Plan Together. Travel Together. Split Fairly.") + add 3-step How It Works section |
| `UI-06` | **P2** | Accessibility & Print | Missing `prefers-reduced-motion` global rule and `@media print` cleanup | Add both to `src/app/globals.css` |
| `UI-07` | **P3** | Mobile Overflow (`320px`–`430px`) | Header button groups wrap tightly on 320px viewports | Use responsive flex-wrap + `TripWorkspaceNav` scrollable tab bar |
