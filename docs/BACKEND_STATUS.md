# Backend Status — IEDC TEC CONNECT

## Storage Architecture Decision

- **Photos and posters** (profile photos, event posters, B.Tech/media uploads) are stored in **Google Drive**.
  - Keep the Drive folder **private** (never public).
  - In Phase 4: **resize images before upload**, serve them **through the app** (`/api/files/[id]`) with **access checks and caching**.
- **User details and all other data** (users, sessions, auth tokens, notices, important notice banner, events, registrations, payments, certificates, contacts, B.Tech resource records, ideas, quote override, notification settings, reminder sends, audit log, games) are stored in **Supabase**.
- **Admin login** remains env-driven (`ADMIN_PASSWORD` + `SESSION_SECRET`, email `admin@iedctec`, name `Admin`).

## Adapter Selection & Fail-Closed Production Rule

All remote credentials are **server-only** (never `NEXT_PUBLIC_`).

| Service | Env vars | All blank (dev/test) | All blank (`NODE_ENV=production`) | Only some filled | All filled |
|---|---|---|---|---|---|
| **Data store** | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Local JSON (`LOCAL_DATA_DIR/store.json`) | **Throws error (fails closed)** | Throws `ServiceConfigError` | Supabase PostgREST adapter |
| **File storage** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID` | Local disk (`LOCAL_DATA_DIR/uploads/`) | **Throws error (fails closed)** | Throws `ServiceConfigError` | Google Drive v3 adapter |

Direct calls to `createLocalDataStore()` and `createLocalFileStorage()` also throw when `NODE_ENV=production`.


## RBAC / Admin auth (current, verified)
- Reserved admin login is env-driven (`ADMIN_PASSWORD` + `SESSION_SECRET`/`AUTH_SECRET`), signed HTTP-only `iedc_session` cookie.
- Server re-reads non-admin user's post from user store on every request; demotion takes effect immediately. No client role headers trusted.
- Single permission table: `web/src/config/roles.ts` (`ADMIN_SECTION_PERMISSIONS`) enforced by `requirePermission(section)` in API routes and `AdminGuard` in UI.
- Post management is admin-only (`GET /api/users`, `PATCH /api/users/:id/post`); assignable posts student/student_lead/faculty_coordinator only; reserved admin protected; last faculty coordinator protected; audit records actor + old/new post.
- `/admin` proxy requires signed-in session; API/page guards are authoritative.
## Phase Status

- **Phase 1 — Data Layer & File Storage Adapters**: **Done**
  - Unified `DataStore` and `FileStorage` interfaces.
  - Persistent local implementations under gitignored `web/.local-data/` (dev/test only; fail closed in production).
  - Supabase PostgREST adapter and Google Drive v3 OAuth2 refresh-token adapter ready (zero extra SDK deps; secrets redacted in errors).
  - SQL migration `db/migrations/003_auth_and_app_tables.sql` (run after `001` and `002`; adds `admin` post, `email_verified_at`, `LOWER(email)` unique index, `auth_tokens`, and enables RLS on all tables).
  - Blank server-only entries in `web/.env.example` and setup instructions in `docs/SETUP.md`.
- **Phase 2 — Student Auth**: Pending (not started)
  - Password hashing, DB-backed signup/login/logout/sessions, dev-only console email provider interface for verification & password reset.
- **Phase 3 — Feature Migration**: Pending (not started)
  - Move users, notices, banner, events, registrations, certificates, contacts, B.Tech, ideas, quote, audit log, notification settings, and games onto `getDataStore()`.
- **Phase 4 — Uploads & Reminder Job**: Pending (not started)
  - Image resizing before upload, app-served files route with access checks and caching, private Google Drive folder, `CRON_SECRET`-protected reminder job with duplicate-send prevention. Push and payments stay off.
- **Phase 5 — Hardening & Docs**: Pending (not started)
  - Turn mocks off, consistent rate limiting, structured error logging, final Supabase/Drive connection checklist.

## Cannot Be Verified Without Real Accounts

- Running `db/migrations/001`–`003` on a real Supabase Postgres database (RLS, `CHECK`, and `UNIQUE` constraints).
- Live Supabase PostgREST round-trips with `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
- Real Google OAuth2 refresh-token exchange, token renewal, multipart upload into the private Drive folder, download, and delete.
