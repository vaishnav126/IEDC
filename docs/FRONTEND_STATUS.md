# Frontend Status (verified)

Verified against code in `web/src` (2026-04-04). Focus: what the UI actually provides now.

## What the frontend provides
- **Public pages:** home, events list/detail, register flow, notices list/detail, important notice banner display, B.Tech resources, games hub + 6 game pages (word-guess, number-merge, logic-gates, pattern-puzzle, sudoku, tech-quiz), contact, about, profile, login, signup, privacy/terms/cookie-policy.
- **Auth UI:** login/signup forms; session-aware top bar/menu. Reserved admin signs in via the same login flow (email `admin@iedctec` + admin password) and gets an admin session.
- **Admin panel (`/admin`, role-gated):** dashboard cards filtered by role/section permission. Sections/pages: events, notices, important notice, games, B.Tech, ideas, certificates, contacts, quote, activity log, users, DB health. `AdminGuard` enforces per-section access client-side (APIs remain authoritative).
- **Post management UI (admin only):** `/admin/users` lists/searches users and lets admin assign `student` / `student_lead` / `faculty_coordinator` with confirmation; reserved admin is locked/read-only.
- **Role-aware navigation:** hamburger shows "Admin Panel" only for roles allowed to access admin panel (admin/faculty_coordinator/student_lead). Dashboard/cards also hide unauthorized sections.
- **UX/infra:** PWA components (service worker/register/install/offline), toast/confirm dialogs, skeletons, theme/accessibility settings.

## Screens/flows still mock-backed or partially wired
- Many admin/content screens call APIs that currently persist to in-memory mock arrays/local stores rather than a production DB (events, notices, ideas, contacts, important notice, certificates, games admin, quote, audit log, etc.). Data may reset depending on runtime/storage mode.
- User list/post changes work through the user-store interface (`getDataStore().users` with mock fallback) and work in current mock/local mode; full DB-backed user management depends on backend Phase 3/auth completion.
- Student auth UX exists, but full DB-backed verification/reset is not complete (backend Phase 2 pending).
- DB health page is admin-only and will show unhealthy when Supabase is not configured.

## Feature flags (from `web/src/config/features.ts`)
- `PUSH_NOTIFICATIONS_ENABLED = false` (V1 off)
- `REMINDER_AUTOMATION_ENABLED = false` (V1 off)
- `GOOGLE_LOGIN_ENABLED = false` (V1 off)
- `EVENT_FEE_ENABLED = false` (V1 off; registrations free)

## Remaining frontend items (known)
- Migrate screens off mock assumptions as backend routes move to real DB.
- Polish loading/empty/error states consistently across all admin screens.
- Add/expand client-side tests (currently mostly server/lib tests; no broad component E2E suite).
- Lint has pre-existing warnings (hook deps / set-state-in-effect / unused eslint-disable) to clean up.
- Profile/avatar upload UX depends on Phase 4 file-serving/resizing work.
- Any payment/push/reminder UI should remain behind flags until backend/support is real.