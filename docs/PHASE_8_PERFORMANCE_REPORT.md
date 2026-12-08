# TripSplit Phase 8 — Performance Report

- **Production Build:** Next.js 16 Turbopack compiled in `1496ms`, 18/18 pages generated cleanly.
- **OS-Aware Turbopack Config (`next.config.ts`):** `turbopackPluginRuntimeStrategy: "forceWorkerThreads"` is scoped strictly to `process.platform === "win32"` so Linux/Vercel builds run with native worker settings.
- **Client Bundle Optimization:** `Leaflet` map is dynamically loaded with `ssr: false` (`TripMap.tsx`); `Recharts` containers use explicit `height={240}` and `min-w-0`.
- **Caching:** Public geocoding (`/api/geocode`) caches Nominatim queries for 15 minutes; private trip financial data is never cached publicly.
