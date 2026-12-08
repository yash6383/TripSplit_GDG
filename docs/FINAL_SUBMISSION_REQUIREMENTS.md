# TripSplit — Final Submission Requirements Checklist

This checklist separates items completed locally in the codebase from final deployment/portal actions that require the project owner.

---

## Completed & Ready in Workspace

- [x] **Interactive No-Signup Evaluator Demo (`/trips/demo/itinerary`, `/expenses`, `/balances`, `/settlement`, `/final-report`):** Upgraded so evaluators can test the multi-stop Rajasthan itinerary, Leaflet map, Day 4 late-joiner splits (`Neha`), live balances (`₹0.00` global invariant), Exact Bitmask DP settlement, analytics charts, and CSV/PDF export triggers without logging in.
- [x] **Comprehensive `README.md` & `docs/GETTING_STARTED.md`:** Accurately documents Tech Stack, Architecture, SQL Migrations `001`–`008`, `.env.example`, commands, and verified tests.
- [x] **System Architecture, ER & Workflow Diagrams (`docs/diagrams/*.mmd`):** 5 Mermaid diagrams grounded in actual migrations and TypeScript modules.
- [x] **Real UI Screenshots (`submission/screenshots/*.png`):** 8 desktop (`1440×900`) and mobile (`390×844`) captures verified with zero mobile overflow (`scrollWidth: 390`).
- [x] **QA, Project Audit & Technical Innovation Reports:**
  - `docs/PHASE_9_FINAL_PROJECT_AUDIT.md`
  - `docs/PHASE_9_FINAL_QA_REPORT.md`
  - `docs/TECHNICAL_DOCUMENTATION.md`
  - `docs/TECHNICAL_INNOVATION.md`
- [x] **Presentation & Demo Aids:**
  - `docs/DEMO_SCRIPT.md` (3–5 minute live jury walkthrough)
  - `docs/DEMO_VIDEO_STORYBOARD.md` (2-minute video recording guide)
  - `submission/PROJECT_SUBMISSION_DESCRIPTION.md` (Hack2Skill/Devfolio submission text)

---

## Pending External Owner Actions (Before Portal Submission)

1. **Commit & Push Phase 9 Files to GitHub:**
   ```powershell
   git add .
   git commit -m "Phase 9: interactive 4-tab demo, docs, diagrams, screenshots, and QA reports"
   git push origin main
   ```
   *(Verify `.env.local` does not appear in `git status` before pushing.)*

2. **Deploy Live Application to Vercel (`vercel.com/new`):**
   - Import `yash6383/TripSplit_GDG`.
   - Set environment variables from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`).
   - Add `<your-vercel-url>/auth/callback` to **Supabase → Authentication → URL Configuration → Redirect URLs**.
   - Test `<your-vercel-url>/api/health` and `<your-vercel-url>/trips/demo/itinerary`.

3. **Record 2-Minute Demo Video (Optional / Recommended by PDF):**
   - Follow [`docs/DEMO_VIDEO_STORYBOARD.md`](DEMO_VIDEO_STORYBOARD.md) and upload to YouTube/Loom/Google Drive (unlisted/public).

4. **Update Placeholders & Submit on Hack2Skill:**
   - Replace placeholders in `README.md` and `submission/PROJECT_SUBMISSION_DESCRIPTION.md` with your live Vercel URL, team member names, and video link.
   - *(Note: User explicitly confirmed **no `.pptx` slide deck is required** for this submission.)*
