# TripSplit Phase 8 — Production Deployment Architecture

- **Frontend & Serverless API Routes:** **Vercel** (Next.js 16 App Router, zero separate backend server needed)
- **Database, Auth & Realtime:** **Supabase** (PostgreSQL + RLS + `@supabase/ssr` cookie auth + Realtime)
- **Version Control:** **GitHub** (connected to Vercel for automatic builds on push)
- **Maps & Routing:** OpenStreetMap tiles (client-side Leaflet), Nominatim (`/api/geocode`), OSRM (`/api/route`)
- **Required Env Vars:**
  - Public: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`
  - Server-only secrets: None required in Next.js (`service_role` key is never used in frontend or Next.js routes).
