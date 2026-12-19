# IEDC TEC CONNECT ? Launch Checklist / Audit (100+ students)

**Audit date:** 2026-12-19  
**Scope:** `web/` app + repo docs/config/preview. Verified by reading code.  
**Execution note:** Node/npm/npx were **not available on PATH** in this environment (`Get-Command node,npm,npx` returned nothing), so build/lint/typecheck/tests/npm audit could not be executed. Results are recorded below.

## Status legend
- **Done** = implemented and usable for MVP (within current architecture)
- **Partial** = exists but incomplete/risky/not production-ready
- **Not done** = missing

## 1) Features

| Item | Status | Evidence (file/endpoint) | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Home (`/`) | Partial | `web/src/app/page.tsx`, `components/home/*`, `/api/important-notice`, `/api/notices`, `/api/events`, `/api/me/summary` | Depends on mock/in-memory APIs; quick status only when auth returns; no real caching/pagination concerns but data is mock | Should-have | S |
| Notices list/detail | Partial | `app/notices/page.tsx`, `app/notices/[id]/page.tsx`, `/api/notices*` | Real DB/storage, admin moderation workflow audit, rich attachments upload | Should-have | M |
| Events list/detail | Partial | `app/events/page.tsx`, `app/events/[id]/page.tsx`, `/api/events*` | Real DB, image upload for posters, timezone/ICS hardening, pagination | Blocker | M |
| Event registration/cancel (direct on event) | Partial | `components/events/EventRegisterButton.tsx`, `POST/DELETE /api/events/:id/register` | Real auth/session, atomic DB transaction/capacity lock, duplicate constraint in DB, abuse protection | Blocker | M |
| Registered events (`/my-events`) | Partial | `app/my-events/page.tsx`, `/api/registrations`, `/api/events` | Depends on mock auth/registrations; no pagination; no server-side "my registrations" endpoint with join | Should-have | S |
| Certificates | Not done (real) / Partial (UI mock) | `app/certificates/page.tsx`, `lib/mock-data.ts` (`mockCertificates`) | No certificate API/DB/storage/issue workflow; download links point to mock paths | Should-have (post-launch if not promised) | M |
| Profile | Partial | `app/profile/page.tsx`, `/api/me`, `/api/me/photo`, `/api/auth/logout` | Real auth, persistent profile storage, real photo storage/CDN, session logout | Blocker | M |
| Login/Signup | Partial (mock only) | `app/login/page.tsx`, `app/signup/page.tsx`, `lib/api.ts` mock fallback; **no** `/api/auth/login|signup` routes | Real auth provider/routes, password reset, verification, secure sessions | Blocker | L |
| Settings | Partial | `app/settings/page.tsx`, `/api/me/notification-settings`, localStorage prefs | Real persistence for account settings, working delete-account endpoint, push subscription backend | Should-have | M |
| Game Center + 6 games | Partial | `app/games/*`, `components/games/*`, `/api/games/*`, `lib/game-storage.ts`, `lib/games-client.ts` | In-memory server store resets on restart; no DB-backed score history; sync is stats-only; anti-cheat casual only | Should-have | M |
| Games admin | Partial | `app/admin/games/page.tsx`, `/api/admin/games*` | Auth/roles depend on mock auth; no audit log; in-memory data | Should-have | S |
| Idea Bin | Partial | `app/ideas/page.tsx`, `/api/ideas*` | Real DB, moderation notifications, spam/rate limits | Nice-to-have | S |
| Contacts | Partial | `app/contacts/page.tsx`, `/api/contacts` | Real editable data source/CMS/admin, verified real contacts | Should-have | S |
| B.Tech resources | Partial | `app/btech/page.tsx`, `lib/mock-data.ts` | Real curated content source, link validation/CMS | Nice-to-have | S |
| Admin screens (notices/events/ideas/important notice/users/games) | Partial | `app/admin/*`, corresponding `/api/admin/*` and content APIs | Real auth/roles, DB persistence, audit logs, better user management/list endpoint | Blocker | M |
| Important notice banner | Partial | `components/home/ImportantNoticeBanner.tsx`, `/api/important-notice`, `/api/admin/important-notice*` | DB persistence, scheduling UX validation, admin audit | Should-have | S |
| Quote of day | Done (local deterministic) | `config/quotes.ts`, `components/home/QuoteSection.tsx` | Final approved quote list/content review | Nice-to-have | S |
| PWA install basics | Partial | `public/manifest.json`, `public/sw.js`, settings registers SW on push opt-in | Proper icons, offline strategy, SW registration on load/install flow, manifest theme fix | Should-have | S |

## 2) Backend

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Real database | Not done | `lib/mock-data.ts`, `lib/*store*.ts`, `lib/repos/games.ts` all in-memory; only SQL sketches in `db/migrations/001_role_based_content.sql`, `docs/db/games.sql` | Provision DB, apply migrations, implement repos/queries, backups | Blocker | L |
| Real auth and sessions | Not done | `lib/auth.ts` returns mock user; no login/signup routes; logout stub | Auth provider (Supabase/Firebase/Auth.js/custom), sessions/cookies, password reset, email verification | Blocker | L |
| File storage (photos/posters/certificates) | Not done | `/api/me/photo` stores data URL in memory; events/certificates use URL strings/mock | Object storage (S3/GCS/Supabase/Firebase), signed URLs, deletion | Blocker | M |
| Email | Not done | No email integration in code | Transactional email for verification/reset/important notices (if needed) | Should-have | M |
| Push pipeline | Not done | `lib/notifications.ts` logs only; `sw.js` can display push; no subscription API/VAPID send | Subscription storage, VAPID keys, send worker, permission UX | Nice-to-have | M |
| Scheduled jobs (reminders) | Partial | `/api/jobs/event-reminders/route.ts` exists | Cron secret auth, real scheduler wiring, dedupe/sent markers, real user/contact channels | Should-have | S |
| Payments | Not done (and not needed at launch) | `lib/payment-store.ts` empty; event register sets `pending_payment` but no gateway; README/spec not requiring online payments | Keep disabled at launch; if later: Razorpay order/verify/webhook/idempotency | Nice-to-have (post-launch) | L |

## 3) Security

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Server-side role checks on admin endpoints | Partial | Admin APIs use `requireRole` (`/api/admin/*`, notices/events/ideas admin ops) | Real auth backing; currently mock auth can make first mock user admin-like; add audit/logging | Blocker | M |
| Input validation | Partial | Manual validation in many routes (`lib/validate.ts`, event/notice/idea/games rules) | Central schema validation (zod etc.) would help; some routes accept loose fields; file upload validation is basic | Should-have | M |
| Rate limiting | Partial | Only games score/sync (`lib/rate-limit.ts`) | Rate limit login/signup/register/ideas/notifications endpoints; distributed limiter for prod | Should-have | S |
| Upload limits/type checks | Partial | Photo upload checks JPEG/PNG/WebP + 2MB (`/api/me/photo`) | Poster/certificate uploads not implemented; virus/malware/storage scanning policy if needed | Should-have | S |
| Secrets handling / .gitignore | Partial | `web/.gitignore` ignores `.env*.local`, `.next`, `node_modules`; no `.env` committed found | Root `.gitignore` missing; add explicit secret/key patterns, deployment secret docs | Should-have | S |
| CORS | Partial / default | No CORS config in API routes/Next config | Define allowed origins if frontend/backend split; deny by default for credentialed requests | Should-have | S |
| Session security | Not done | No real sessions; mock auth headers | HttpOnly/Secure/SameSite cookies, CSRF strategy, session rotation/logout invalidation | Blocker | M |
| Dependency vulnerabilities (`npm audit`) | Not run | Node/npm unavailable in environment | Run `npm audit` in `web/` and patch high/critical issues | Blocker | S |

## 4) Privacy and legal

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Privacy policy / terms content | Not done | Settings links to `#privacy` and `#terms` anchors but no actual policy/terms pages/content | Publish real policy + terms pages (college-approved) | Blocker | M |
| Consent for phone/email/photo | Not done | Profile collects phone/photo; signup collects details; no consent text/checkbox | Add consent language, purpose, retention, optionality | Blocker | S |
| Data deletion working end-to-end | Not done | Settings "Delete account" calls `DELETE /api/me` (no route); shows "not available" | Implement deletion/anonymization flow for DB, files, registrations, scores | Should-have | M |
| College review note | Not done | N/A | **Review privacy/terms/consent/retention with college authority before launch.** | Blocker | S |

## 5) Performance and scale (100+ concurrent students)

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Database indexes | Partial (SQL only) | `docs/db/games.sql` defines useful indexes/unique constraints; `001_role_based_content.sql` has partial indexes | Apply to real DB; add indexes for events/notices/registrations/ideas lookups | Should-have | S |
| Pagination | Partial | Notices/events APIs accept `limit`; admin scores/leaderboard limited | Add cursor/page pagination for events/notices/registrations/admin lists | Should-have | S |
| Caching | Partial | Leaderboard has 30s in-memory cache + `Cache-Control: private, max-age=30` | Real cache strategy/CDN headers for public lists; avoid stale in-memory per-instance cache | Nice-to-have | S |
| Image sizes/optimization | Not done | `next.config.mjs` no image config; event posters use `<img>`/URLs; photo upload stores data URL | Use optimized storage/CDN, size limits, responsive images/next/image where appropriate | Should-have | M |
| Bundle size | Not measured | No build output available (node unavailable) | Run `next build` and inspect route bundles | Should-have | S |
| Load-risk areas | Partial | In-memory stores, no rate limits on most routes, no DB transactions, reminder/notification loops over arrays | Move to DB, atomic registration increments, rate limiting, pagination | Blocker | M |

## 6) Reliability

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Error pages | Partial | `app/not-found.tsx` exists | Add `app/error.tsx` (and optionally `global-error.tsx`, route loading states) | Should-have | S |
| Offline behaviour | Partial | `sw.js` has push/click but no fetch caching; manifest exists | Decide offline scope; cache shell/static assets carefully; show offline state | Nice-to-have | M |
| Backups | Not done | No DB/storage yet | DB backups/PITR, storage backup/versioning policy | Blocker | M |
| Logging and monitoring | Not done | `console.log/warn` in notifications/reminders only | Structured logs, error tracking (Sentry etc.), uptime/health checks | Should-have | M |
| Backend-down behaviour | Partial | Some pages show load errors; `home-data.ts` falls back to mock when API fails | For production, replace silent mock fallback with explicit degraded-state UI; health checks | Should-have | S |

## 7) Quality

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Test coverage | Partial | `web/tests/content-helpers.test.ts` (Vitest-style, not wired), `web/src/lib/games/rules.test.mjs`, `web/src/lib/games/logic.test.mjs` | Wire test runner/scripts; add API/repo tests (daily-once, leaderboard tie, sync merge, registration race), component/e2e smoke | Should-have | M |
| Accessibility check | Partial | Some labels/aria/live regions used; theme supports high contrast/reduce motion/text size | Run axe/lighthouse/manual keyboard/screen-reader audit; fix issues | Should-have | M |
| Browser and phone testing | Not run | No run logs | Test Chrome/Edge/Safari/Android/iOS, small screens, PWA install | Should-have | M |
| PWA installability | Partial | `manifest.json`, `sw.js`, icon placeholder | Real icons (192/512 PNG), theme color alignment, install prompt/SW registration strategy, HTTPS | Should-have | S |
| SEO/metadata | Partial | Root metadata in `app/layout.tsx`; `app/robots.ts`/`app/sitemap.ts` absent | Add per-page metadata where useful, robots/sitemap, OG image, canonical domain | Nice-to-have | S |

## 8) Content and branding

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Real logo | Not done | `public/icon-placeholder.svg`, TopBar "IEDC" placeholder | Real logo assets (SVG/PNG), favicon/app icons | Should-have | S |
| Real contacts | Partial/mock | `lib/mock-data.ts` mock contacts; API serves mock | Confirm real names/phones/emails/socials and update source | Blocker | S |
| Real notices/events | Partial/mock | `mock-data.ts` | Seed real content via admin/DB | Blocker | S |
| Final quotes | Partial | `config/quotes.ts` static list | Content review/approval | Nice-to-have | S |
| PWA icons | Not done | Manifest references SVG placeholder only | PNG icons 192/512/maskable, apple touch icon | Should-have | S |

## 9) Deployment

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Hosting plan | Not done | No infra files | Choose host (Vercel/Fly/Render/VPS) + DB/storage provider | Blocker | S |
| Environment setup | Partial | `.env.example` exists | Real env vars for DB/auth/storage/cron/VAPID/site URL | Blocker | S |
| Domain | Not done | No config | Purchase/configure college subdomain | Should-have | S |
| HTTPS | Not done (deployment) | No deploy config | Enforced HTTPS at host/CDN | Blocker | S |
| Deployment steps | Partial | `docs/SETUP.md` has local steps only | CI/CD + production deploy/runbook | Should-have | S |
| Rollback | Not done | No runbook | Versioned deploys, DB migration rollback plan, backup restore test | Should-have | M |

## 10) Launch-day operations

| Item | Status | Evidence | What is missing | Priority | Effort |
|---|---|---|---|---:|---:|
| Admin accounts created | Not done | Mock users only | Create real faculty/student-lead accounts and verify role access | Blocker | S |
| Moderation plan | Not done | Admin screens exist but no process docs | Define who posts notices/events, review ideas, handle bad game scores | Should-have | S |
| Support/report handling | Not done | No support contact flow beyond static email | Define support owner/channel, bug report path, escalation | Should-have | S |

## Blockers to launch (priority order)

1. **Real auth + sessions** (login/signup routes, session cookies, logout, protected APIs). Evidence: `lib/auth.ts` mock user; missing `/api/auth/login|signup`.
2. **Real database persistence** for users/events/notices/registrations/ideas/games. Evidence: in-memory stores reset on restart.
3. **Server-side security hardening for production** (real role enforcement on real users, session/CSRF/CORS/rate limits, cron secret). Evidence: mock auth + no cron secret + limited rate limiting.
4. **Registration correctness under load** (atomic capacity/duplicate checks). Evidence: in-memory array checks in registration routes.
5. **File storage** for profile photos/posters/certificates (no data URLs in DB). Evidence: `/api/me/photo` data URL.
6. **Legal/content readiness**: privacy policy, terms, consent, college review, real contacts/notices/events. Evidence: settings placeholders; mock content.
7. **Deployment basics**: hosting/domain/HTTPS/env/secrets/backup/monitoring. Evidence: no infra config.
8. **Dependency/build verification**: install, build, lint, typecheck, tests, npm audit. Evidence: node/npm unavailable in this environment; no executed results.

## Suggested work order

1. Pick backend stack (Supabase/Firebase/NextAuth+DB) and implement real auth/session.
2. Create DB schema/migrations (users/events/notices/registrations/ideas/games/settings) and replace in-memory repos.
3. Implement missing auth endpoints + secure cookie/session behavior; wire `DELETE /api/me`.
4. Make event registration atomic (unique constraint + transaction) and add rate limits.
5. Add file storage for photos/posters/certificates.
6. Add privacy/terms/consent content and college review sign-off.
7. Add monitoring/logging/backups, cron secret, and production env/deploy pipeline.
8. Run npm audit/fix, build/lint/typecheck/tests, and phone/browser QA.
9. Seed real content/admin accounts and do a 100-user load smoke.

## Division of work (frontend vs backend)

| Area | Frontend tasks (owner A) | Backend tasks (owner B) | Priority |
|---|---|---|---|
| Auth | Wire login/signup/profile/logout UI to real endpoints; handle sessions/expired state; remove local signed-out mock hacks | Implement `/api/auth/login/signup/logout`, session cookies, password reset/verification, `getCurrentUser` from session | Blocker |
| Database | Handle pagination/loading/error states for real lists | Provision DB, migrations, repos, indexes, backups | Blocker |
| Events/registration | Improve form/status UX, empty/error states, pagination UI | Atomic register/cancel, capacity constraints, admin CRUD persistence | Blocker |
| Profile/settings | Add consent/privacy/terms pages/links; account deletion UX | Persist profile/settings/privacy fields; implement `DELETE /api/me`; real photo storage | Blocker |
| Games | Keep local-first UX; handle sync conflicts visibly if needed; admin polish | Move games repo to DB, anti-abuse/rate limits, score moderation audit | Should-have |
| Notices/important notice | Admin UX polish, preview states | Persist notices/banner, scheduling, audit metadata | Should-have |
| Files/media | Upload UI progress/errors; use optimized image URLs | Object storage, signed URLs, validation, deletion | Blocker |
| Notifications/reminders | Push opt-in UX, settings clarity | VAPID subscription endpoints, send pipeline, cron secret + dedupe | Nice-to-have |
| QA/release | Browser/mobile/PWA/accessibility QA; content entry | CI/CD, env/secrets, logs/monitoring, backups, npm audit fixes | Blocker |
