# IEDC TEC CONNECT ? Site Guide (verified against code)

> **Source of truth:** the code in `web/src/` (and repo config). This guide was written by reading the actual code on 2026-12-19. Where older docs disagree with code, the mismatch is listed in [Mismatches with older docs](#mismatches-with-older-docs).

## Project overview

**What it is.** IEDC TEC CONNECT is a mobile-first web app for the IEDC cell at Thejus Engineering College. It provides announcements, events, event registration, certificates, contacts, B.Tech resources, profile/settings, an Idea Bin, and a casual Game Center.

**Who uses it.**
- **Students** (default): browse notices/events/contacts/B.Tech, register for events, view own registrations/certificates/profile, submit ideas, play games, manage settings.
- **Student leads (`post=student_lead`)**: admin access for content moderation/management (notices, events, important notice, ideas, games, users list view) via `/admin/*` and admin APIs.
- **Faculty coordinators (`post=faculty_coordinator`)**: same as student lead plus role/post changes (`PATCH /api/users/:id/post` is faculty-only).
- **Admins (legacy `role=admin`)**: legacy field exists in type; real content permission checks use `post` (`ADMIN_POSTS = student_lead|faculty_coordinator`).

**Tech stack / versions (from `web/package.json`, `web/package-lock.json`).**
- Next.js `14.2.5` (App Router), React `18.2.0`, React DOM `18.2.0`.
- TypeScript `5.5.4` (`strict: true`), ESLint `8.57.0` + `eslint-config-next 14.2.5`.
- No backend framework/DB/ORM/auth library; API routes are Next.js route handlers with in-memory mock stores.
- Styling: plain CSS (`web/src/styles/globals.css` + `tokens.css`), no Tailwind (despite older prompt mentioning Tailwind).
- Package lock: `lockfileVersion 3`, 0 packages recorded in lockfile `packages` map (lockfile appears incomplete/uninstalled in this workspace state).

## Folder tree (purpose)

```text
IEDC/                                 Repo root
??? README.md                         Repo overview, intended routes/nav, design notes (partially outdated vs code)
??? db/
?   ??? migrations/
?       ??? 001_role_based_content.sql  SQL sketch for role/post/notices/events/ideas/registrations changes
??? docs/                             Project docs/specs/audits
?   ??? db/
?   ?   ??? games.sql                 Full SQL schema for games feature (real DB migration target)
?   ??? AGENT_HANDOFF.md              Multi-agent coordination rules / ownership map
?   ??? AGENT_MESSAGES.md             Agent coordination messages
?   ??? API_SPEC.md                   Intended/partially real API contracts (games section updated to real)
?   ??? BRAND.md                      Ember Glow brand guide
?   ??? CONTACTS_PAGE_SPEC.md         Contacts page implementation spec
?   ??? DATA_CONTRACTS.md             Shared entity contract notes (TS types are source of truth)
?   ??? DESIGN_SYSTEM.md              Original design system (older palette; see mismatches)
?   ??? HOME_PAGE_SPEC.md             Home page spec
?   ??? LAUNCH_CHECKLIST.md           Launch-readiness audit (this audit)
?   ??? MASTER_PLAN.md                Original master plan
?   ??? README.md                     Docs index
?   ??? REGISTRATION_AGENT_HANDOFF.md Registration agent handoff
?   ??? REGISTRATION_PAGE_SPEC.md     Registration flow spec (standalone page now redirect)
?   ??? SETUP.md                      Local setup steps
?   ??? SITE_GUIDE.md                 This complete code-verified guide
?   ??? TASK_PROMPTS.md               Ready-made section-agent prompts
??? preview/                          Static HTML/JS/CSS preview mirror (manual sync)
?   ??? app.js                        Preview app logic/data/routes (includes Word Guess demo, theme/menu)
?   ??? index.html                    Preview shell markup
?   ??? styles.css                    Preview styles (Ember Glow tokens mirrored)
??? scripts/                          Utility scripts (currently empty)
??? web/                              Next.js app
    ??? .env.example                  Env var template (API base, mock switch)
    ??? .eslintrc.json                ESLint extends next/core-web-vitals
    ??? .gitignore                    Ignores env local, .next, out, node_modules
    ??? next-env.d.ts                 Next.js TS env declarations
    ??? next.config.mjs               Next config (reactStrictMode only)
    ??? package.json                  Scripts/dependencies
    ??? package-lock.json             NPM lockfile (appears incomplete)
    ??? tsconfig.json                 TS config (strict, bundler resolution, @/ not configured)
    ??? public/
    ?   ??? icon-placeholder.svg      Placeholder app icon/SVG used by manifest/SW/notifications
    ?   ??? manifest.json             PWA manifest
    ?   ??? sw.js                     Service worker (push + notification click; no offline cache)
    ??? tests/
    ?   ??? content-helpers.test.ts   Vitest-style unit test for util helpers (not wired to script/deps)
    ??? src/
        ??? app/                      App Router pages + API route handlers
        ??? components/               Shared UI/layout/home/games/contacts/registration/theme components
        ??? config/                   Static config (site/nav/theme/roles/games/quotes)
        ??? lib/                      Types, mock data, stores, auth helpers, API client, utils, game logic
        ??? styles/                   Global CSS + design tokens
```

## `web/src` file map (every file)

### `web/src/app/` (pages + API)
- `app/layout.tsx` ? root layout, metadata/manifest/icon, theme-init script (pre-paint), wraps with `ClientProviders` + `AppShell`.
- `app/page.tsx` ? Home page client component: important notice, hero, quick status strip (auth summary), section grid, notice/event previews, quote.
- `app/not-found.tsx` ? 404 page.
- `app/admin/AdminGuard.tsx` ? client-side admin guard (checks `/api/me` post; redirects); server APIs still enforce.
- `app/admin/page.tsx` ? admin landing links (includes Games).
- `app/admin/events/page.tsx` ? admin event create/toggle/delete UI.
- `app/admin/games/page.tsx` ? admin games config/leaderboard moderation/reset UI.
- `app/admin/ideas/page.tsx` ? admin idea review/status UI.
- `app/admin/important-notice/page.tsx` ? admin important banner create/deactivate UI.
- `app/admin/notices/page.tsx` ? admin notice create/pin/delete UI.
- `app/admin/users/page.tsx` ? admin/faculty role-post management UI (scaffold; loads current user only).
- `app/api/admin/games/route.ts` ? admin list/update game enabled config.
- `app/api/admin/games/[id]/leaderboard/reset/route.ts` ? admin reset game scores/stats (requires confirm).
- `app/api/admin/games/[id]/scores/route.ts` ? admin recent scores list for moderation.
- `app/api/admin/games/[id]/scores/[scoreId]/route.ts` ? admin delete bad score.
- `app/api/admin/important-notice/route.ts` ? admin list/create important notices.
- `app/api/admin/important-notice/[id]/route.ts` ? admin deactivate important notice.
- `app/api/auth/logout/route.ts` ? stub logout; clears common auth cookie names.
- `app/api/contacts/route.ts` ? public contacts list (sorted/group-filtered from mock).
- `app/api/events/route.ts` ? public events list + admin create event.
- `app/api/events/[id]/route.ts` ? public event detail + admin patch/delete.
- `app/api/events/[id]/register/route.ts` ? auth register/cancel for event (also `GET` registration status); handles paid-event pending-payment flow.
- `app/api/games/config/route.ts` ? public game enabled flags.
- `app/api/games/stats/route.ts` ? auth current-user game stats.
- `app/api/games/sync/route.ts` ? auth idempotent local-stats merge.
- `app/api/games/[id]/leaderboard/route.ts` ? public leaderboard (auth optional for `me`).
- `app/api/games/[id]/score/route.ts` ? auth score submission.
- `app/api/ideas/route.ts` ? admin list ideas + auth create idea.
- `app/api/ideas/[id]/route.ts` ? idea detail (public read by id) + admin status/review-note update (notifies owner).
- `app/api/ideas/mine/route.ts` ? auth list current user's ideas.
- `app/api/important-notice/route.ts` ? public active important notice.
- `app/api/jobs/event-reminders/route.ts` ? cron-style reminder job endpoint (no cron secret auth).
- `app/api/me/route.ts` ? auth profile get/patch (supports `showOnLeaderboard`; blocks post/role/id/email changes).
- `app/api/me/notification-settings/route.ts` ? auth get/patch notification settings.
- `app/api/me/photo/route.ts` ? auth profile photo upload (multipart, type/size validated, stored as data URL mock).
- `app/api/me/summary/route.ts` ? auth home-summary counts.
- `app/api/notices/route.ts` ? public notices list + admin create notice (notifies users).
- `app/api/notices/[id]/route.ts` ? public notice detail + admin patch/delete.
- `app/api/registrations/route.ts` ? legacy auth registrations get/create.
- `app/api/registrations/me/route.ts` ? auth current user's registration for event.
- `app/api/users/[id]/post/route.ts` ? faculty-only post/role assignment.
- `app/btech/page.tsx` ? public B.Tech resources page (from mock data).
- `app/certificates/page.tsx` ? certificates page (requires sign-in; uses mock certificates/profile).
- `app/contacts/page.tsx` ? contacts page (loads `/api/contacts`, fallback to mock).
- `app/events/page.tsx` ? events listing with filters and direct register/cancel.
- `app/events/[id]/page.tsx` ? event detail, register button, share, add-to-calendar (.ics).
- `app/games/page.tsx` ? Game Center hub (config-aware, local streaks, post-login sync trigger).
- `app/games/[slug]/page.tsx` ? game route switch + disabled-game message.
- `app/ideas/page.tsx` ? Idea Bin (auth-aware submit/list own ideas).
- `app/login/page.tsx` ? login form (calls API client login, triggers game sync).
- `app/my-events/page.tsx` ? signed-in user's registered events.
- `app/notices/page.tsx` ? notice board list.
- `app/notices/[id]/page.tsx` ? notice detail.
- `app/profile/page.tsx` ? profile/login state, edit profile, photo upload, sign-out.
- `app/register/[eventId]/page.tsx` ? redirects to `/events/[eventId]` (standalone registration removed).
- `app/settings/page.tsx` ? settings (appearance/accessibility/notifications/games privacy/about/legal/delete-account UI).
- `app/signup/page.tsx` ? signup form (calls API client signup, triggers game sync).

### `web/src/components/`
- `components/Providers.tsx` ? client providers wrapper (`PreferencesProvider`, `ToastProvider`).
- `components/README.md` ? component folder notes (mentions old 3-icon taskbar; outdated).
- `components/contacts/ContactActions.tsx` ? call/email/copy/social actions.
- `components/contacts/ContactCard.tsx` ? contact card.
- `components/contacts/ContactGroupSection.tsx` ? grouped contacts section.
- `components/contacts/GeneralContactCard.tsx` ? general IEDC contact card.
- `components/events/EventRegisterButton.tsx` ? register/cancel button with optimistic UI, pending-payment state.
- `components/games/GameShell.tsx` ? shared game layout + modal/result/stats helpers.
- `components/games/LeaderboardModal.tsx` ? per-game leaderboard modal.
- `components/games/LogicGatesGame.tsx` ? Logic Gates game.
- `components/games/MemoryMatchGame.tsx` ? Memory Match game.
- `components/games/MiniSudokuGame.tsx` ? Mini Sudoku game.
- `components/games/NumberMergeGame.tsx` ? Number Merge game.
- `components/games/TechQuizGame.tsx` ? Startup & Tech Quiz game.
- `components/games/WordGuessGame.tsx` ? Word Guess game.
- `components/home/EventPreviewList.tsx` ? home upcoming-events preview.
- `components/home/HeroBanner.tsx` ? home hero.
- `components/home/HomeSectionGrid.tsx` ? home all-sections grid (from nav config).
- `components/home/ImportantNoticeBanner.tsx` ? important notice banner.
- `components/home/NoticePreviewList.tsx` ? home latest notices preview.
- `components/home/QuickStatusStrip.tsx` ? logged-in quick status cards.
- `components/home/QuoteSection.tsx` ? daily quote display.
- `components/layout/AppShell.tsx` ? global shell (TopBar + main + BottomTaskbar).
- `components/layout/BottomTaskbar.tsx` ? fixed bottom nav from `BOTTOM_NAV_ITEMS`.
- `components/layout/TopBar.tsx` ? brand, profile/login link, hamburger menu, local sign-out hint logic.
- `components/registration/EventSummaryCard.tsx` ? event summary card for registration flow (legacy flow support).
- `components/registration/RegistrationForm.tsx` ? legacy registration form component (not used by current redirect page).
- `components/theme/PreferencesProvider.tsx` ? theme/text/accessibility preferences context + localStorage + DOM apply.
- `components/ui/Badge.tsx` ? small badge.
- `components/ui/Button.tsx` ? button.
- `components/ui/Card.tsx` ? card wrapper.
- `components/ui/EventCardHeader.tsx` ? event card header/meta.
- `components/ui/SectionCard.tsx` ? section nav card.
- `components/ui/StatusBadge.tsx` ? status pill.
- `components/ui/ToastProvider.tsx` ? toast context/provider/viewport.

### `web/src/config/`
- `config/games.ts` ? game definitions for `/games/[slug]` route (`GAMES`, `getGameBySlug`).
- `config/navigation.ts` ? nav items, bottom-nav selection, menu items, `GAME_ITEMS` for hub.
- `config/quotes.ts` ? quote list and deterministic `getQuoteForDate`.
- `config/roles.ts` ? `ADMIN_POSTS`.
- `config/site.ts` ? site name/college/tagline/description/contact/socials.
- `config/theme.ts` ? theme token mirror/reference (keep synced with CSS).

### `web/src/lib/`
- `lib/api.ts` ? client API wrapper (`apiFetch`), typed endpoint functions, mock fallback behavior.
- `lib/auth.ts` ? mock auth (`getCurrentUser` reads `x-user-id`/`x-user-post`), role guards, JSON error helper.
- `lib/daily.ts` ? IST date-key and seeded RNG helpers for daily games.
- `lib/game-storage.ts` ? localStorage game stats/state (`iedc_games_v1`) and result recording.
- `lib/games-client.ts` ? game score submit queue/retry, leaderboard/stats/config fetch, one-time sync.
- `lib/games/logic.test.mjs` ? Node tests for Sudoku validity/uniqueness and Logic Gates solvability.
- `lib/games/rules.test.mjs` ? Node tests for score validation/rules.
- `lib/games/rules.ts` ? server-side game validation, daily key checks, display name/privacy, score comparison.
- `lib/home-data.ts` ? home page data loaders with mock fallback.
- `lib/important-notice-store.ts` ? in-memory important notice store.
- `lib/mock-data.ts` ? mock users/notices/events/registrations/certificates/contacts/resources/ideas.
- `lib/notification-settings.ts` ? default/merge/quiet-hours notification settings logic.
- `lib/notification-store.ts` ? in-memory per-user notification settings store.
- `lib/notifications.ts` ? notification delivery planning/fan-out mock (console log; no real push).
- `lib/payment-store.ts` ? empty in-memory payment store placeholder.
- `lib/rate-limit.ts` ? in-memory rate limiter.
- `lib/repos/games.ts` ? in-memory games repo (config/scores/stats/leaderboard/sync/admin moderation).
- `lib/types.ts` ? shared domain types.
- `lib/utils.ts` ? formatting/validation/registration-open helpers.
- `lib/validate.ts` ? request body field validation helpers.

### `web/src/styles/`
- `styles/globals.css` ? global styles, utility-ish classes, app shell wash, buttons/inputs/cards/status/toasts.
- `styles/tokens.css` ? Ember Glow design tokens (light/dark/high-contrast/color-blind/text-size).

## Routes table (App Router pages)

| Route | File | What it does | Access (UI / actual) | API endpoints called (directly or via lib) | Data source |
|---|---|---|---|---|---|
| `/` | `web/src/app/page.tsx` | Home hub: important notice, hero, quick status, section grid, notice/event previews, quote | Public; quick status hidden when unauth | `/api/important-notice`, `/api/notices?limit=3&pinnedFirst=true`, `/api/events?upcoming=true&limit=3&openFirst=true`, `/api/me/summary` (all via `home-data.ts`/fetch) | Real API routes backed by mock stores + mock fallback in `home-data.ts` |
| `/notices` | `web/src/app/notices/page.tsx` | Notice board list (pinned first) | Public | `GET /api/notices?pinnedFirst=true` (via `api.listNotices`) | Real API route, mock/in-memory notices |
| `/notices/[id]` | `web/src/app/notices/[id]/page.tsx` | Notice detail | Public | `GET /api/notices/:id` (via `api.getNotice`) | Real API route, mock/in-memory |
| `/events` | `web/src/app/events/page.tsx` | Event list/filter/search + register/cancel actions | Public list; register requires auth | `GET /api/events?upcoming=true&openFirst=true`; register button calls `POST/DELETE /api/events/:id/register` | Real API routes, mock/in-memory |
| `/events/[id]` | `web/src/app/events/[id]/page.tsx` | Event detail, register/cancel, share, .ics download | Public detail; register requires auth | `GET /api/events/:id`; register button calls `POST/DELETE /api/events/:id/register` | Real API routes, mock/in-memory |
| `/register/[eventId]` | `web/src/app/register/[eventId]/page.tsx` | Redirect only to event detail | Public | none | N/A (redirect) |
| `/my-events` | `web/src/app/my-events/page.tsx` | User's registered events list | UI requires sign-in; page fetches auth endpoints | `GET /api/me`, `GET /api/registrations`, `GET /api/events` | Real API routes, mock/in-memory |
| `/certificates` | `web/src/app/certificates/page.tsx` | Certificate list/download links | UI sign-in gate | `GET /api/me`; certificates from `mockCertificates` in client | Mixed: profile real API/mock; certificates mock-only (no API) |
| `/contacts` | `web/src/app/contacts/page.tsx` | Contact groups + general contact | Public | `GET /api/contacts` (direct fetch) | Real API route with mock fallback |
| `/profile` | `web/src/app/profile/page.tsx` | Profile view/edit/photo/upload/sign-out/login CTA | Public page; edit requires auth | `GET/PATCH /api/me`, `POST /api/me/photo`, `POST /api/auth/logout` | Real API routes, mock auth/in-memory mutation |
| `/login` | `web/src/app/login/page.tsx` | Sign-in form | Public | `POST /api/auth/login` via `api.login` (mock fallback token) then optional `POST /api/games/sync` | Mock-capable; no real login route exists |
| `/signup` | `web/src/app/signup/page.tsx` | Sign-up form | Public | `POST /api/auth/signup` via `api.signup` (mock fallback) then optional `POST /api/games/sync` | Mock-capable; no real signup route exists |
| `/settings` | `web/src/app/settings/page.tsx` | Theme/text/accessibility, notifications, games leaderboard visibility, about/legal/delete UI | Public page; server-backed prefs require auth for API saves | `GET/PATCH /api/me`, `GET/PATCH /api/me/notification-settings`; delete calls `DELETE /api/me` (not implemented) | Mixed real APIs + localStorage |
| `/btech` | `web/src/app/btech/page.tsx` | B.Tech resource links grouped by type | Public | none | Mock data (`mockResources`) |
| `/ideas` | `web/src/app/ideas/page.tsx` | Idea Bin submit + list own ideas | Public page; submit/list mine requires sign-in | `GET /api/me`, `GET /api/ideas/mine`, `POST /api/ideas` | Real API routes, mock/in-memory |
| `/games` | `web/src/app/games/page.tsx` | Game Center hub, enabled flags, streaks, sync trigger | Public | `GET /api/games/config`, `GET /api/me` (trigger), `POST /api/games/sync` via helper | Real API + localStorage |
| `/games/[slug]` | `web/src/app/games/[slug]/page.tsx` | Renders selected game or disabled message | Public (unless disabled by config) | `GET /api/games/config` | Real API + local game components |
| `/admin` | `web/src/app/admin/page.tsx` | Admin landing links | Client-guarded admin posts; APIs enforce | `GET /api/me` (guard/page) | Real API/mock auth |
| `/admin/notices` | `web/src/app/admin/notices/page.tsx` | Admin notice CRUD-lite | Admin-guarded | `/api/notices`, `/api/notices/:id` | Real API, mock store |
| `/admin/events` | `web/src/app/admin/events/page.tsx` | Admin event create/update/delete | Admin-guarded | `/api/events`, `/api/events/:id` | Real API, mock store |
| `/admin/ideas` | `web/src/app/admin/ideas/page.tsx` | Admin idea review/status changes | Admin-guarded | `/api/ideas`, `/api/ideas/:id` | Real API, mock store |
| `/admin/important-notice` | `web/src/app/admin/important-notice/page.tsx` | Manage important banner | Admin-guarded | `/api/admin/important-notice`, `/api/admin/important-notice/:id` | Real API, in-memory store |
| `/admin/users` | `web/src/app/admin/users/page.tsx` | Change role/post (scaffold) | Admin-guarded UI; patch endpoint faculty-only | `GET /api/me`, `PATCH /api/users/:id/post` | Real API, mock users |
| `/admin/games` | `web/src/app/admin/games/page.tsx` | Enable/disable games, view leaderboard, delete/reset scores | Admin-guarded | `/api/admin/games`, `/api/admin/games/:id/scores`, `/api/admin/games/:id/scores/:scoreId`, `/api/admin/games/:id/leaderboard/reset`, `/api/games/:id/leaderboard` | Real API, in-memory games repo |

## API table

Notes: ?Real route? means a Next.js route handler exists. ?Real store? means persistent DB; none were found. Most handlers use in-memory module/global stores or `mock-data.ts` arrays.

| Method | Path | File | Auth / role | What it does | Store |
|---|---|---|---|---|---|
| POST | `/api/auth/logout` | `web/src/app/api/auth/logout/route.ts` | Public | Stub logout; clears common auth cookie names | No session store (cookie clear only) |
| GET | `/api/contacts` | `web/src/app/api/contacts/route.ts` | Public | List contacts, optional `group` filter, sorted | Mock data (`mockContacts`) |
| GET | `/api/events` | `web/src/app/api/events/route.ts` | Public | List events; supports `upcoming`, `open`, `openFirst`, `limit` | Mock data (`mockEvents`) |
| POST | `/api/events` | `web/src/app/api/events/route.ts` | Auth + admin post (`student_lead`/`faculty_coordinator`) | Create event (validates required fields/date/capacity/fee) | In-memory mutation of `mockEvents` |
| GET | `/api/events/:id` | `web/src/app/api/events/[id]/route.ts` | Public | Event details | Mock data |
| PATCH | `/api/events/:id` | `web/src/app/api/events/[id]/route.ts` | Auth + admin post | Partial update event | In-memory mutation |
| DELETE | `/api/events/:id` | `web/src/app/api/events/[id]/route.ts` | Auth + admin post | Delete event | In-memory mutation |
| GET | `/api/events/:id/register` | `web/src/app/api/events/[id]/register/route.ts` | Auth | Current user's registration for event | Mock registrations |
| POST | `/api/events/:id/register` | `web/src/app/api/events/[id]/register/route.ts` | Auth | Register for event (deadline/capacity/duplicate checks; paid => pending_payment) | Mock registrations + mock payments + in-memory counters |
| DELETE | `/api/events/:id/register` | `web/src/app/api/events/[id]/register/route.ts` | Auth | Cancel registration; decrements count | Mock registrations/in-memory |
| GET | `/api/notices` | `web/src/app/api/notices/route.ts` | Public | List notices; `limit`, `pinnedFirst` | Mock data (`mockNotices`) |
| POST | `/api/notices` | `web/src/app/api/notices/route.ts` | Auth + admin post | Create notice; notifies users | In-memory mutation + notification mock |
| GET | `/api/notices/:id` | `web/src/app/api/notices/[id]/route.ts` | Public | Notice detail | Mock data |
| PATCH | `/api/notices/:id` | `web/src/app/api/notices/[id]/route.ts` | Auth + admin post | Update notice title/body/pinned | In-memory mutation |
| DELETE | `/api/notices/:id` | `web/src/app/api/notices/[id]/route.ts` | Auth + admin post | Delete notice | In-memory mutation |
| GET | `/api/registrations` | `web/src/app/api/registrations/route.ts` | Auth | Legacy: get current user's active registration by `eventId` | Mock registrations |
| POST | `/api/registrations` | `web/src/app/api/registrations/route.ts` | Auth | Legacy: create registration (validates eligibility/fields) | Mock registrations/events |
| GET | `/api/registrations/me` | `web/src/app/api/registrations/me/route.ts` | Auth | Current user's registration for `eventId` | Mock registrations |
| GET | `/api/ideas` | `web/src/app/api/ideas/route.ts` | Auth + admin post | List ideas, optional `status` filter | Mock ideas |
| POST | `/api/ideas` | `web/src/app/api/ideas/route.ts` | Auth | Submit idea | In-memory mutation (`mockIdeas`) |
| GET | `/api/ideas/:id` | `web/src/app/api/ideas/[id]/route.ts` | Public (no role check in handler) | Get idea by id | Mock ideas |
| PATCH | `/api/ideas/:id` | `web/src/app/api/ideas/[id]/route.ts` | Auth + admin post | Update idea status/review note; notify owner | In-memory mutation + notification mock |
| GET | `/api/ideas/mine` | `web/src/app/api/ideas/mine/route.ts` | Auth | Current user's ideas | Mock ideas |
| GET | `/api/important-notice` | `web/src/app/api/important-notice/route.ts` | Public | Current active important notice or null | In-memory store (`important-notice-store.ts`) |
| GET | `/api/admin/important-notice` | `web/src/app/api/admin/important-notice/route.ts` | Auth + admin post | List important notices | In-memory store |
| POST | `/api/admin/important-notice` | `web/src/app/api/admin/important-notice/route.ts` | Auth + admin post | Create/update important notice | In-memory store |
| DELETE | `/api/admin/important-notice/:id` | `web/src/app/api/admin/important-notice/[id]/route.ts` | Auth + admin post | Deactivate important notice | In-memory store |
| GET | `/api/me` | `web/src/app/api/me/route.ts` | Auth | Current user profile | Mock auth user object (`mockUsers[0]`) |
| PATCH | `/api/me` | `web/src/app/api/me/route.ts` | Auth | Update allowed profile fields (`name`, `college`, `semester`, `phone`, `photoUrl`, `showOnLeaderboard`) | In-memory mutation of mock user |
| GET | `/api/me/summary` | `web/src/app/api/me/summary/route.ts` | Auth | Home summary counts | Mock registrations/certificates |
| POST | `/api/me/photo` | `web/src/app/api/me/photo/route.ts` | Auth | Upload profile photo (multipart, JPEG/PNG/WebP <=2MB) | Data URL stored on mock user (no storage) |
| GET | `/api/me/notification-settings` | `web/src/app/api/me/notification-settings/route.ts` | Auth | Get notification settings | In-memory per-user map |
| PATCH | `/api/me/notification-settings` | `web/src/app/api/me/notification-settings/route.ts` | Auth | Update notification settings (merged/defaulted) | In-memory per-user map |
| PATCH | `/api/users/:id/post` | `web/src/app/api/users/[id]/post/route.ts` | Auth + faculty coordinator only | Change a user's post | In-memory mutation (`mockUsers`) |
| GET | `/api/games/config` | `web/src/app/api/games/config/route.ts` | Public | List game enabled config | In-memory games repo |
| GET | `/api/games/stats` | `web/src/app/api/games/stats/route.ts` | Auth | Current user's game stats | In-memory games repo |
| POST | `/api/games/sync` | `web/src/app/api/games/sync/route.ts` | Auth + rate limit | Merge local stats (max-merge, idempotent-ish) | In-memory games repo |
| POST | `/api/games/:id/score` | `web/src/app/api/games/:id/score/route.ts` | Auth + rate limit | Validate + submit score; daily once-per-user/day | In-memory games repo |
| GET | `/api/games/:id/leaderboard` | `web/src/app/api/games/:id/leaderboard/route.ts` | Public; auth optional for `me` | Leaderboard by period (`daily|weekly|alltime`) | In-memory games repo (30s cache) |
| GET | `/api/admin/games` | `web/src/app/api/admin/games/route.ts` | Auth + admin post | List game configs | In-memory games repo |
| PATCH | `/api/admin/games` | `web/src/app/api/admin/games/route.ts` | Auth + admin post | Enable/disable game | In-memory games repo |
| GET | `/api/admin/games/:id/scores` | `web/src/app/api/admin/games/[id]/scores/route.ts` | Auth + admin post | Recent scores for moderation | In-memory games repo internal array |
| DELETE | `/api/admin/games/:id/scores/:scoreId` | `web/src/app/api/admin/games/[id]/scores/[scoreId]/route.ts` | Auth + admin post | Delete bad score | In-memory games repo |
| POST | `/api/admin/games/:id/leaderboard/reset` | `web/src/app/api/admin/games/[id]/leaderboard/reset/route.ts` | Auth + admin post + confirm body | Reset scores/stats for a game | In-memory games repo |
| POST | `/api/jobs/event-reminders` | `web/src/app/api/jobs/event-reminders/route.ts` | None in code (TODO cron secret) | Plans/sends reminder notifications for upcoming registered events | Reads mock events/registrations/users + in-memory notification settings; logs deliveries |

### API gaps / stubs (no route handler)
- No `/api/auth/login` or `/api/auth/signup` route exists (client has mock fallbacks).
- No `/api/me/registrations` route exists (`api.listMyRegistrations()` expects it; My Events currently uses `/api/registrations` + `/api/events` instead).
- No `/api/users` list endpoint (admin users page loads `/api/me` only).
- No `DELETE /api/me` endpoint (settings UI calls it).
- No payment gateway/webhook endpoints.

## Data models and types (source: `web/src/lib/types.ts`)

### Core entities
- **`User`** (`web/src/lib/types.ts`): `id,name,email,phone?,rollNo?,department?,year?,semester?,college?,avatarUrl?,photoUrl?,role('student'|'admin' legacy),post('student'|'student_lead'|'faculty_coordinator'),showOnLeaderboard?,createdAt`. 
  - Used by auth (`lib/auth.ts`), profile APIs, registrations, ideas, games display. `post` controls admin access; `role` is legacy.
- **`Notice`**: `id,title,body,category?,date?,postedBy?,pinned,attachmentUrl?,attachmentName?,createdAt,updatedAt?`.
  - Used by notices APIs/pages/home preview/admin notices.
- **`Event`**: scheduling/registration/publication fields (`id,title,description,date/startAt/endAt,venue,type,mode,posterUrl,registrationDeadline,capacity,registeredCount,registrationOpen,organizer,eligibility,certificateAvailable,fee,contact*,createdAt,updatedAt`).
  - Used by events APIs/pages/registration/reminders/certificates display.
- **`Registration`**: links `eventId` + `studentId`; stores snapshot contact fields and `status`, `attendance`, `registeredAt`, optional `answers`.
  - Used by registration APIs, my-events, event register UI.
- **`Certificate`**: `id,eventId,studentId,eventTitle,issuedAt,certificateUrl,status`.
  - Mock-only in UI; no certificate API/store.
- **`Contact`**: `id,name,role,group,phone,email,photoUrl,socials,department,order`.
  - Used by contacts API/page.
- **`BTechResource`**: academic resource link metadata.
  - Mock-only.
- **`Idea`**: `id,title,description,status,createdBy,createdByName,createdAt,updatedAt,reviewNote`.
  - Used by ideas APIs/pages/admin review.
- **`ImportantNotice`**: banner message/link/active/time window.
  - Used by important-notice store/APIs/home/admin.
- **`NotificationSettings`** + subtypes (`NotificationChannelPrefs`, `ReminderTiming`, `NoticeBoardMode`): per-user notification preferences.
  - Used by settings UI, notification settings API/store, notification planner.
- **`Payment`**: placeholder payment record (`pending/paid/failed/refunded`, `gateway: none|razorpay`).
  - Store exists but no API/use in UI.

### Game-related types (feature-local)
- `lib/games/rules.ts`: `GameId`, `GameScorePayload`, validation result types.
- `lib/repos/games.ts`: `GameConfigRow`, `ScoreRow`, `GameStatsRow`, `LeaderboardEntry`, `SyncStatsInput`.
- `lib/games-client.ts`: `SubmitGameResultInput`, `LeaderboardResponse`.
- `lib/game-storage.ts`: local stats/state schema (`GameStats`, `GameRecord`, `StoreShape`).

### Relationships
- `User (id)` 1..* `Registration (studentId)`.
- `Event (id)` 1..* `Registration (eventId)`.
- `Event (id)` 1..* `Certificate (eventId)` (conceptual; mock only).
- `User (id)` 1..* `Idea (createdBy)`.
- `User (id)` 1..1 `NotificationSettings` (in-memory map key).
- `User (id)` 1..* `game_scores` / 1..1-per-game `game_stats` (games repo / SQL schema).
- `ImportantNotice` is independent (single active banner selected by store logic).

## Config files and what each controls

- `web/src/config/site.ts` ? app name (`IEDC TEC CONNECT`), college name, tagline, description, contact email, social links.
- `web/src/config/navigation.ts` ? source of truth for nav/menu/game hub items: `NAV_ITEMS`, `BOTTOM_NAV_ITEMS` (filtered), `HOME_SECTION_ITEMS`, `REQUIRED_BOTTOM_NAV_KEYS`, `MENU_ITEMS`, `GAME_ITEMS` (hub cards/status/daily/ready).
- `web/src/config/theme.ts` ? TS mirror of Ember Glow tokens; useful reference but runtime styling comes from `styles/tokens.css`.
- `web/src/styles/tokens.css` ? actual runtime design tokens (light/dark/high-contrast/color-blind/text-size, accent/glow/wash vars).
- `web/src/styles/globals.css` ? global base styles and utility classes (`.card`, `.btn`, `.status-pill`, `.toast`, etc.).
- `web/src/config/roles.ts` ? `ADMIN_POSTS` used by guards and server checks.
- `web/src/config/games.ts` ? route-level game definitions for `games/[slug]` (`GAMES`, `getGameBySlug`).
- `web/src/config/quotes.ts` ? quote list and deterministic date-based quote picker.
- `web/.env.example` ? env vars for API base and mock toggle.
- `web/next.config.mjs` ? Next config (minimal).
- `web/tsconfig.json` ? TS strict/bundler config.
- `web/.eslintrc.json` ? lint config.
- `web/public/manifest.json` ? PWA manifest (name/colors/icons/start URL).
- `web/public/sw.js` ? service worker push/notificationclick behavior.
- `db/migrations/001_role_based_content.sql` ? DB migration sketch for posts/notices/events/ideas.
- `docs/db/games.sql` ? DB schema for games tables/indexes/constraints.

## Shared components and hooks (where to use)

### Layout
- `AppShell` (`components/layout/AppShell.tsx`) ? global page frame; already used by root layout.
- `TopBar` ? branding + profile/login + hamburger menu; used by `AppShell`.
- `BottomTaskbar` ? fixed bottom nav from config; used by `AppShell`.

### Providers / hooks
- `ClientProviders` (`components/Providers.tsx`) ? wraps app with preferences + toast providers.
- `usePreferences` / `PreferencesProvider` (`components/theme/PreferencesProvider.tsx`) ? read/update theme/text/accessibility prefs; use in settings or any client component needing prefs.
- `useToast` / `ToastProvider` (`components/ui/ToastProvider.tsx`) ? show transient success/error/info messages.

### UI primitives
- `Button`, `Card`, `Badge`, `StatusBadge`, `SectionCard`, `EventCardHeader`, `ToastProvider` ? shared visual primitives.
- `ErrorState`/`Skeleton`/`Toast.tsx` files referenced by older README do **not** exist (only `ToastProvider.tsx` exists).

### Feature components
- Home: `HeroBanner`, `QuickStatusStrip`, `HomeSectionGrid`, `NoticePreviewList`, `EventPreviewList`, `ImportantNoticeBanner`, `QuoteSection`.
- Events: `EventRegisterButton` (handles register/cancel/pending-payment/optimistic UI).
- Contacts: `GeneralContactCard`, `ContactGroupSection`, `ContactCard`, `ContactActions`.
- Registration (legacy): `EventSummaryCard`, `RegistrationForm` (kept; `/register/[eventId]` now redirects).
- Games: `GameShell`, `LeaderboardModal`, and 6 game components.

## State and storage

### localStorage keys
- `iedc_prefs_v1` ? appearance/accessibility/notification UI prefs (`PreferencesProvider`; JSON).
- `iedc_games_v1` ? local game stats + per-game in-progress state (`lib/game-storage.ts`).
- `iedc_games_pending_v1` ? queued failed score submissions for retry (`lib/games-client.ts`).
- `iedc_games_synced_v1` ? one-time local->server stats sync marker (`lib/games-client.ts`).
- `iedc_signed_out` ? local sign-out hint used by TopBar/profile when mock auth returns a user (`"1"`).
- `iedc_show_on_leaderboard` ? local fallback for games leaderboard visibility when signed out.
- `iedc_name`, `iedc_email`, `iedc_phone`, `iedc_college`, `iedc_semester` ? legacy/local profile fallbacks (settings/profile/signup/login flows).

### Cookies
- No app-set auth cookie in current code. Logout route attempts to clear common names: `session`, `token`, `auth_token`, `next-auth.session-token`.

### Service worker / PWA
- `web/public/manifest.json`: standalone PWA, name `IEDC TEC CONNECT`, theme `#D9480F` (note: differs from Ember Glow accent), placeholder SVG icons.
- `web/public/sw.js`: handles `install/activate`, `push` (shows notification), `notificationclick` (focus/open URL). **No fetch handler / offline asset caching.**
- SW registration is attempted only when user enables push notifications in Settings (`registerPush()` in settings page).

## Environment variables

| Name | Purpose | Required? | Example | Used by |
|---|---|---:|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Base URL for client `apiFetch` (lets frontend point to separate backend) | Optional (empty = same origin `/api/...`) | `https://api.example.com` | `web/src/lib/api.ts` |
| `NEXT_PUBLIC_USE_MOCKS` | `false` disables client mock fallback and forces real API responses | Optional (default behavior treats missing as mock-enabled) | `false` | `web/src/lib/api.ts`, `web/src/lib/home-data.ts` |
| `CRON_SECRET` (not in `.env.example`; TODO in code) | Intended to protect reminder job endpoint | Recommended for prod | `super-secret-token` | **Not implemented**; `app/api/jobs/event-reminders/route.ts` has TODO |

## Auth and roles

> **RBAC update (verified):** single permission table is `web/src/config/roles.ts` (`ADMIN_SECTION_PERMISSIONS`). Server enforces via `requirePermission(section)` (`web/src/lib/auth.ts`); UI uses same table (`AdminGuard`, nav, dashboard). Signed session cookie identifies user; for non-admin users the server re-reads post from the user store on every request (demotion takes effect immediately). Proxy gates `/admin` on signed-in session only; APIs/page guards are authoritative.
>
> | Section | Allowed posts |
> |---|---|
> | events, notices, ideas, important_notice, games, registrations, attendance, certificates, contacts, btech, quote, activity_log | admin, faculty_coordinator, student_lead |
> | users (post management), db_health | admin only |
>
> Post management is admin-only (`GET /api/users`, `PATCH /api/users/:id/post`); assignable posts: student/student_lead/faculty_coordinator only; reserved admin protected; last faculty coordinator cannot be demoted; audit records actor + old/new post.

### How sign-in works now
- There are **no real auth backend routes** (`/api/auth/login`, `/api/auth/signup` missing). `web/src/lib/api.ts` returns mock success payloads when `NEXT_PUBLIC_USE_MOCKS` is not `false`.
- `web/src/lib/auth.ts` `getCurrentUser()` returns `mockUsers[0]` by default (or selected by `x-user-id`/`x-user-post` header). This means server APIs behave as if a mock user is signed in unless real auth is wired.
- `TopBar` uses local `iedc_signed_out` hint in localStorage to simulate signed-out UI state; logout endpoint only clears common cookie names.
- Profile page also has a local signed-out fallback (`iedc_signed_out`) for display.

### Role checks
- **Server-side:** `requireAuth` / `requireRole` in `web/src/lib/auth.ts`. Admin content routes use `ADMIN_POSTS` (`student_lead`, `faculty_coordinator`). `PATCH /api/users/:id/post` requires `faculty_coordinator` only.
- **Client-side:** `AdminGuard` checks `/api/me` and redirects non-admins; this is only UI gating.

### First admin creation
- No real bootstrap flow. Mock default user in `web/src/lib/mock-data.ts` is `post: "faculty_coordinator"` for local testing.
- Migration sketch (`db/migrations/001_role_based_content.sql`) maps existing `role='admin'` to `faculty_coordinator`.
- Real setup requires DB + auth: create first user then set `post='faculty_coordinator'` in DB (or via protected admin process).

## How-to recipes

### Run locally
1. `cd web`
2. `npm install`
3. Copy `.env.example` to `.env.local` (optional; defaults work for mock mode).
4. `npm run dev`
5. Open `http://localhost:3000`

### Build / lint / typecheck
- `npm run build` (Next build)
- `npm run lint` (Next lint)
- `npm run typecheck` (`tsc --noEmit`)
- Tests present but not wired to package scripts: `web/tests/content-helpers.test.ts` (Vitest-style, but Vitest not in deps) and `web/src/lib/games/*.test.mjs` (Node test style; some imports use `.ts` specifiers).

### Add a page
- Create `web/src/app/<route>/page.tsx`.
- Use existing layout/components and `.card`/`.btn` styles.
- If it needs nav visibility, add entry in `web/src/config/navigation.ts` (`NAV_ITEMS` or `MENU_ITEMS`) rather than hardcoding links.
- For data, add/extend `web/src/lib/api.ts` and (if needed) an API route under `web/src/app/api/...`.

### Add a nav item
- Edit `web/src/config/navigation.ts`.
- Bottom bar: set `showInBottomBar: true` and keep order intentional (currently Home/Profile/B.Tech/Contact).
- Home grid: set `showOnHome: true`.
- Top-right menu: add to `MENU_ITEMS`.
- Add icon mapping in `components/layout/BottomTaskbar.tsx` and/or `TopBar.tsx` if a new icon key is used.

### Add a game
1. Add game definition in `web/src/config/games.ts` (slug/title/route/icon/ready/daily).
2. Add hub card entry in `web/src/config/navigation.ts` `GAME_ITEMS`.
3. Create component in `web/src/components/games/<Name>Game.tsx` (use `GameShell`, local storage, optional leaderboard/submit helpers).
4. Wire slug in `web/src/app/games/[slug]/page.tsx`.
5. Add server rules/validation in `web/src/lib/games/rules.ts` and repo handling assumptions in `web/src/lib/repos/games.ts`.
6. Add SQL/default config entry in `docs/db/games.sql`.
7. Add tests for rules/logic.

### Change the accent colour
- Primary source: `web/src/styles/tokens.css` (`--ember-*` and `--accent` values for light/dark).
- Keep `web/src/config/theme.ts` in sync.
- Also update PWA/theme surfaces that hardcode color: `web/public/manifest.json` (`theme_color` currently `#D9480F`) and any brand assets.

### Add an admin screen
- Create `web/src/app/admin/<name>/page.tsx` and wrap content with `AdminGuard`.
- Add link in `web/src/app/admin/page.tsx`.
- Add/extend API route(s) under `web/src/app/api/admin/...` using `requireRole(request, ADMIN_POSTS)`.
- For faculty-only operations use `FACULTY_ONLY`.

### Switch from mock to real backend
- Implement real auth/session and replace `getCurrentUser()` logic.
- Replace in-memory stores (`mock-data.ts`, `*-store.ts`, `repos/games.ts`) with DB-backed repos.
- Add missing routes (`/api/auth/login`, `/api/auth/signup`, maybe `/api/me/registrations`, `/api/users`, `DELETE /api/me`).
- Set `NEXT_PUBLIC_USE_MOCKS=false` and `NEXT_PUBLIC_API_BASE_URL` if backend is separate.
- Move secrets to env vars; protect cron endpoint with secret; add DB migrations.

### Deploy
- No deployment config files (Vercel/Netlify/Docker) found. Standard Next.js deploy works once Node env exists.
- Build command: `npm run build`; start: `npm run start`.
- Set env vars, connect real DB/auth/storage, and configure cron for reminders.

## Conventions and patterns

- **Naming:** route folders are kebab-case; components PascalCase; API handlers `GET/POST/PATCH/DELETE` in `route.ts`.
- **Styling:** use existing tokens/CSS classes; Ember Glow accent is controlled by CSS vars. Avoid heavy shadows; respect high-contrast/reduced-motion/data-theme.
- **Client data loading:** pages typically use `useEffect` + local loading/error/empty states.
- **API shape:** `{ data: ... }` on success, `{ error: { message } }` on errors (mostly).
- **Validation:** server routes manually validate with `lib/validate.ts` and custom checks; no schema library.
- **Auth checks:** server-side via `requireAuth`/`requireRole`; client-side guards are convenience only.
- **State:** mock/in-memory stores reset on server restart; local-first game stats in localStorage.

## Mismatches with older docs (code is authoritative)

- `README.md` says bottom taskbar has only Contact/Registration/Profile and Home is logo-only; actual bottom nav is **Home/Profile/B.Tech/Contact** (`config/navigation.ts`). Registration is not in bottom bar.
- `README.md` says `/register` registration hub; actual registration is direct on event cards and `/register/[eventId]` redirects to `/events/[id]`.
- `docs/MASTER_PLAN.md` / `docs/DESIGN_SYSTEM.md` describe older palette and ?3 icons only / registration in taskbar?; code uses Ember Glow and different nav.
- `docs/DATA_CONTRACTS.md` is missing newer fields/types used in code: `User.showOnLeaderboard`, `Event.fee`, `ImportantNotice`, `NotificationSettings`, `Payment` details used by code.
- `docs/API_SPEC.md` still documents some stub/proposed behavior (and says no auth required in places) but code has real handlers for many endpoints; games are implemented; some documented endpoints are missing (`/api/auth/login`, `/api/auth/signup`, `/api/users` list, `/api/me/registrations` path differs).
- `components/README.md` says bottom taskbar only Contact/Registration/Profile and lists UI files that don?t exist.
- `web/tests/content-helpers.test.ts` imports `vitest` but Vitest is not in `package.json` and no test script exists.
- `web/public/manifest.json` theme/background colors (`#D9480F`) do not match current Ember Glow accent (`#C23F0C` light).
- `.env.example` mentions ?Set to false to use real backend?? but code treats mock mode as enabled unless `NEXT_PUBLIC_USE_MOCKS === "false"` and also has real in-memory API handlers regardless; this is ambiguous.
