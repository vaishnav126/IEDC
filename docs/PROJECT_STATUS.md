# Project Status (verified)

Verified against code in this workspace on 2026-04-04 (local session). This is a point-in-time status; re-run checks after changes.

## Summary
- Core V1 web app exists (Next.js App Router under `web/`) with public pages, auth routes, admin pages, and game/notice/event/contact/idea/certificate APIs.
- **RBAC/admin access extension (this session):** single permission table (`web/src/config/roles.ts`) enforced server-side via `requirePermission(section)` and client-side via `AdminGuard`/role-aware nav. Reserved-admin env-password login/session preserved. Per-request post re-read from user store for non-admin users (stale-cookie demotion takes effect immediately). Admin-only post management endpoint/UI (`/api/users`, `/api/users/[id]/post`, `/admin/users`) with reserved-admin protections and audit (actor + old/new post).
- Data/auth are partially real, partially mock/in-memory (see below).

## Built / verified
- Reserved admin env-password login (`ADMIN_PASSWORD`, `admin@iedctec`) + signed HTTP-only session cookie (`SESSION_SECRET`).
- RBAC permission table and server enforcement for admin-guarded routes; proxy signed-in gate for `/admin`.
- Post management (admin only) with validation, last-faculty-coordinator guard, reserved-admin protections, and audit entries including old/new post.
- Admin audit/activity log capture for admin actions (in-memory).
- Local file/JSON data-store adapters; Supabase/Drive adapter code present.
- Tests/typecheck/lint/build runnable with Node at `%LOCALAPPDATA%\fnm_multishells\28264_1798655522101`.

## Partly built / mock-backed
- Many domain routes still read/write in-memory mock arrays (events/notices/ideas/contacts/registrations/certificates/important notice/games/quotes etc.), though some now use store interfaces/fallbacks.
- Student signup/login exists as route/UI flow but full DB-backed student auth/verification/reset is not complete (Phase 2 pending per BACKEND_STATUS).
- Audit log persistence is in-memory.

## Not built / pending
- Full migration of domain routes to Supabase/DataStore (BACKEND_STATUS Phase 3).
- Upload hardening (resize, app-served files, private Drive) and reminder job hardening (Phase 4).
- Production hardening (turn mocks off where appropriate, consistent rate limiting/logging) (Phase 5).
- Real Supabase migration execution + live Supabase/Drive round-trip verification (needs real credentials/accounts).

## Risks / launch blockers
- Mock/in-memory data for core domains means data is not durable/production-safe until migrated to DB.
- No real DB migrations verified against a live Supabase project in this session.
- Student auth is not fully production-ready (Phase 2 pending).
- `npm run lint` passes with warnings (pre-existing), not clean.
- `.local-data/`/local store behavior is dev/test only; production must be configured to fail closed when remote config missing.
- Repo has unrelated pre-existing working-tree changes; this session did not commit/push.

## Real check results (this session)
Environment: Node v26.15.1, npm 11.21.3 at `C:\Users\vaish\AppData\Local\fnm_multishells\28264_1798655522101` (node not on PATH). Commands run from `web/`.

| Check | Result | Notes |
|---|---|---|
| `npm run typecheck` | PASS | `tsc --noEmit` exit 0 |
| `npm run lint` | PASS (warnings) | exit 0; 0 errors, 17 warnings (pre-existing; incl. react-hooks/exhaustive-deps and one unused eslint-disable warning) |
| `npm run test` | PASS | 88 pass, 0 fail, 0 skipped (includes RBAC matrix/exhaustion test, stale-cookie demotion, admin-only post change, reserved-admin protections, audit actor/old-new, encoding scan) |
| `npm run build` | PASS | `next build --webpack` exit 0; compiled successfully; static/dynamic routes generated |

## Commands used (PowerShell)
```powershell
$env:PATH="C:\Users\vaish\AppData\Local\fnm_multishells\28264_1798655522101;$env:PATH"
cd "C:\Users\vaish\OneDrive\Documents\iedc connect\IEDC\web"
npm run typecheck
npm run lint
npm run test
npm run build
```