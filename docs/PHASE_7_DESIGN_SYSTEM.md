# TripSplit Phase 7 — Design System

## 1. Semantic Color Tokens (Tailwind v4)
- **Primary Accent:** Teal (`#0d9488` / `teal-600`, hover `teal-700`, soft `teal-50`)
- **Secondary Accent:** Sky / Indigo (`sky-600`, `indigo-600`)
- **Background & Surface:** Neutral Slate (`bg-slate-50`, cards `bg-white`, subtle `bg-slate-50/70`)
- **Typography:** Deep Navy (`text-slate-900`), Body (`text-slate-600`), Muted (`text-slate-500`)
- **Semantic Status:**
  - Success / Owed: `emerald-700` / `bg-emerald-50` (paired with text labels `OWED`, `CONFIRMED`, `Gets back`)
  - Warning / Pending: `amber-800` / `bg-amber-100` (paired with `PENDING`, `Joined later`, `Left`)
  - Error / Owes: `rose-700` / `bg-rose-50` (paired with `OWES`, `DISPUTED`)

## 2. Typography Hierarchy
- **Page Title:** `text-lg sm:text-xl font-bold tracking-tight text-slate-900`
- **Hero Headline:** `text-4xl sm:text-5xl font-bold tracking-tight text-slate-900`
- **Section Title:** `text-sm font-semibold uppercase tracking-wider text-slate-600`
- **Monetary Values:** `font-mono font-bold tabular-nums`

## 3. Accessibility & Motion
- Visible focus rings (`focus-visible:ring-2 focus-visible:ring-teal-500`)
- Color is never used alone; every status badge includes explicit text + Lucide icon
- `@media (prefers-reduced-motion: reduce)` disables non-essential transitions
