# Backend Handoff (current verified state)

This document is for the backend collaborator. It reflects the code in `IEDC/` as verified in this session (see test/build results in `docs/PROJECT_STATUS.md`). Do not treat older notes as authoritative where they conflict with code.

## Stack / runtime
- App: Next.js (App Router) in `web/` (TypeScript). Tests are Node `node --test` over compiled `web/src` (see `web/scripts/run-tests.mjs`).
- Build command uses webpack: `next build --webpack` (see `web/package.json`). On this Windows machine dev/build should use `--webpack`.
- Data layer is interface-driven (`DataStore` / file storage adapters). Many API routes still use in-memory mock arrays; some admin flows (users/post management) go through the data-store interface.

## Auth model (current)
- **Reserved admin (env-driven, real):** login email `admin@iedctec` (constants in `web/src/lib/admin-identity.ts`) with `ADMIN_PASSWORD`. Name `Admin`. This is not a normal DB user.
- **Session cookie:** signed HTTP-only cookie `iedc_session` (name overridable by env), HMAC-SHA256 signed with `SESSION_SECRET` (or `AUTH_SECRET` fallback). Payload carries user identity (`uid`, email, name, post snapshot) + iat/exp. TTL `SESSION_TTL_DAYS` (default 14). Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production. See `web/src/lib/server/session.ts`.
- **Per-request authorization truth:** `web/src/lib/auth.ts` verifies the signed session, then for **non-admin users re-reads the current post from the user store on every request** (`getDataStore().users.getById()`, with mock fallback). Reserved admin is accepted only when the session maps to the reserved admin identity/email. This makes demotion/promotion effective immediately (stale cookie does not retain access).
- **No role-header trust:** client `x-iedc-*` identity/role headers are ignored for auth. Only test helper `x-iedc-unauthenticated: 1` forces unauthenticated.
- **Proxy:** `web/src/proxy.ts` gates `/admin/*` on presence of a valid signed session only (it cannot reliably read the store in every runtime). It redirects unauthenticated users to `/login?next=...`. API routes and page guards are authoritative.
- **Admin stub/mock auth:** `AUTH_STUB_ALLOW_MOCK=false` in `web/src/lib/auth.ts`. `ADMIN_ALLOW_MOCK_AUTH=false` blocks mock admin auth in production.

## Roles and permission table (single source of truth)
Defined in `web/src/config/roles.ts` (`ADMIN_SECTION_PERMISSIONS`, `canAccessSection`, `requirePermission` in `web/src/lib/auth.ts`).

| Section | Allowed posts | Notes |
|---|---|---|
| events | admin, faculty_coordinator, student_lead | |
| notices | admin, faculty_coordinator, student_lead | |
| ideas | admin, faculty_coordinator, student_lead | |
| important_notice | admin, faculty_coordinator, student_lead | |
| games | admin, faculty_coordinator, student_lead | |
| registrations | admin, faculty_coordinator, student_lead | |
| attendance | admin, faculty_coordinator, student_lead | |
| certificates | admin, faculty_coordinator, student_lead | |
| contacts | admin, faculty_coordinator, student_lead | |
| btech | admin, faculty_coordinator, student_lead | |
| quote | admin, faculty_coordinator, student_lead | |
| activity_log | admin, faculty_coordinator, student_lead | |
| users | **admin only** | post management |
| db_health | **admin only** | DB health |

- Admin panel access roles: admin, faculty_coordinator, student_lead (students cannot access `/admin`).
- Post-management rules: only admin may change posts; assignable posts are `student`, `student_lead`, `faculty_coordinator` only (never `admin`); reserved admin account cannot be edited/demoted/deleted/assigned; cannot demote the last `faculty_coordinator`. Implemented in `web/src/app/api/users/[id]/post/route.ts` + `web/src/lib/server/user-store.ts` + `web/src/lib/content-rules.ts`.
- Every admin-permission API route must use `requirePermission(section)` (not ad-hoc role checks). The RBAC test (`web/src/lib/tests/admin-rbac.test.mjs`) scans admin route handlers for `requirePermission` and fails if a guarded handler is missing from the matrix.

## Endpoint -> section/role matrix (admin-guarded handlers)
(From code; verified by `web/src/lib/tests/admin-rbac.test.mjs`.)

| Method | Endpoint | Section | Allowed |
|---|---|---|---|
| GET | /api/admin/audit | activity_log | admin, faculty_coordinator, student_lead |
| GET/POST | /api/admin/btech/resources | btech | admin, faculty_coordinator, student_lead |
| PATCH/DELETE | /api/admin/btech/resources/:id | btech | admin, faculty_coordinator, student_lead |
| GET | /api/admin/certificates | certificates | admin, faculty_coordinator, student_lead |
| DELETE | /api/admin/certificates/:id | certificates | admin, faculty_coordinator, student_lead |
| GET/POST | /api/admin/events/:id/certificates | certificates | admin, faculty_coordinator, student_lead |
| GET | /api/admin/db-health | db_health | admin only |
| PATCH | /api/admin/events/:id/attendance | attendance | admin, faculty_coordinator, student_lead |
| GET | /api/admin/events/:id/registrations | registrations | admin, faculty_coordinator, student_lead |
| GET/PATCH | /api/admin/games | games | admin, faculty_coordinator, student_lead |
| POST | /api/admin/games/:id/leaderboard/reset | games | admin, faculty_coordinator, student_lead |
| GET | /api/admin/games/:id/scores | games | admin, faculty_coordinator, student_lead |
| DELETE | /api/admin/games/:id/scores/:scoreId | games | admin, faculty_coordinator, student_lead |
| GET/POST | /api/admin/important-notice | important_notice | admin, faculty_coordinator, student_lead |
| DELETE | /api/admin/important-notice/:id | important_notice | admin, faculty_coordinator, student_lead |
| GET/POST/DELETE | /api/admin/quote | quote | admin, faculty_coordinator, student_lead |
| GET | /api/users | users | admin only |
| PATCH | /api/users/:id/post | users | admin only |
| POST | /api/contacts | contacts | admin, faculty_coordinator, student_lead |
| PATCH/DELETE | /api/contacts/:id | contacts | admin, faculty_coordinator, student_lead |
| POST | /api/events | events | admin, faculty_coordinator, student_lead |
| PATCH/DELETE | /api/events/:id | events | admin, faculty_coordinator, student_lead |
| GET | /api/ideas | ideas | admin, faculty_coordinator, student_lead |
| GET/PATCH | /api/ideas/:id | ideas | admin, faculty_coordinator, student_lead |
| POST | /api/notices | notices | admin, faculty_coordinator, student_lead |
| PATCH/DELETE | /api/notices/:id | notices | admin, faculty_coordinator, student_lead |

Public/auth routes (not admin-permission guarded): `/api/auth/login|logout|signup`, public reads like `/api/events` GET, `/api/notices` GET, `/api/contacts` GET, `/api/important-notice`, `/api/quote`, `/api/me` (auth required), etc.

## Real vs mock/in-memory (current)
- **Real / enforced now:** reserved-admin env-password login; signed session cookie; per-request post re-read for non-admin users; permission-table enforcement on admin routes/pages; proxy signed-in gate for `/admin`; audit log recording for admin actions (in-memory store); rate limiting on sensitive endpoints.
- **Store-backed (interface, with mock fallback):** user list/read/post update via `web/src/lib/server/user-store.ts` using `getDataStore().users` (local JSON data store when configured; mock array fallback).
- **Still mock/in-memory in route handlers:** many content domains (events/notices/ideas/contacts/registrations/certificates/important notice/games/quotes etc.) are primarily in-memory mock arrays / local stores; not fully DB-backed end-to-end. `docs/BACKEND_STATUS.md` tracks phase status.
- **Supabase/Drive adapters exist** (code) but real Supabase/Drive behavior cannot be fully verified without real credentials/accounts.

## Data-store interfaces & adapters
- Interfaces: `web/src/lib/server/data-store.ts` (DataStore/users/sessions/auth tokens/content), `web/src/lib/server/storage.ts` selects adapters.
- Local: `local-data-store.ts` (JSON under `web/.local-data/`, dev/test; fails closed in production), `local-file-storage.ts`.
- Remote: `supabase-data-store.ts` (PostgREST), `gdrive-file-storage.ts` (Google Drive v3, OAuth2 refresh token). Selection: all required env vars set => remote; all blank in dev => local; partial/missing in production => fail closed / config error.
- File storage: private Google Drive intended; uploads served through app (Phase 4 design). Never make Drive folder public.

## Migrations (run in order)
Located in `db/migrations/` (verified present):
1. `001_role_based_content.sql` - adds `post`/`photo_url` to users (idempotent) and role/content columns used by later phases.
2. `002_backend_foundation_schema.sql` - core schema (users/events/notices/contacts/ideas/registrations/certificates/audit/reminders/etc., constraints/indexes). Run after 001.
3. `003_auth_and_app_tables.sql` - enables RLS, adds `admin` to post check, `email_verified_at`, lower(email) unique index, `auth_tokens`, etc. Run after 001 and 002.

(There is no `003_idea_submissions.sql` in the repo; only 001-003 above exist.)

## Env variable names (names only; never commit values)
- Auth/session: `SESSION_SECRET` (or `AUTH_SECRET`), `SESSION_COOKIE_NAME`, `SESSION_TTL_DAYS`, `ADMIN_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_ALLOW_MOCK_AUTH`, `AUTH_REQUIRE_SIGNED_IN`
- Data store: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
- File storage: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID`
- Local dev: `LOCAL_DATA_DIR`
- Other: `NEXT_PUBLIC_SITE_URL` (and feature/notification-related vars as present in `.env.example`)

## Test / build commands (from `web/`)
Use Node/npm (if not on PATH, use the fnm multishell node). 
- `npm run typecheck`
- `npm run lint`
- `npm run test` (compiles selected TS to `.test-build` then runs `node --test` on `web/src/lib/tests/*.test.mjs`)
- `npm run build` (=`next build --webpack`)

## Known limitations / next phases
- Most domain data is still mock/in-memory in routes; migrate routes to `getDataStore()` (Phase 3 in BACKEND_STATUS).
- Student auth (real DB-backed signup/login/verification/reset) is not fully implemented (Phase 2 pending).
- File uploads/resizing/serving + reminder job hardening pending (Phase 4).
- Audit log is in-memory; should move to persistent store.
- `/admin/db-health` is admin-only and may return 500 when DB not configured (expected in local/mock mode); RBAC still enforces 403/401 correctly.
- Real Supabase/Drive migrations and live round-trips not verified without real accounts.
