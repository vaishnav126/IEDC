# API Spec (V1)

This spec defines the minimal backend contracts needed by section agents. It keeps frontend and backend work aligned.


## PROPOSED (frontend-needed, not yet backend-confirmed)
These are additive frontend needs. Backend collaborator may adjust; frontend calls them via web/src/lib/api.ts with mock fallback.

### GET /api/notices/:id (public)
Response: { "data": Notice } (404 if missing). Used by /notices/[id].

### GET /api/me/registrations (auth) (alias of /api/registrations/me)
Response: { "data": [ Registration & { event?: Event } ] } (current user's registrations, optionally with embedded event summary).

### GET /api/me/certificates (auth)
Response: { "data": [{ "id","eventId","eventTitle","issuedAt","certificateUrl","status" }] }

### POST /api/auth/login (public)
Body: { "email": string, "password": string }
Response: { "data": { "user": User, "session?": ... } } (or sets session cookie).

### POST /api/auth/signup (public)
Body: { "name": string, "email": string, "password": string, "phone?": string }
Response: { "data": { "user": User } }

### POST /api/auth/forgot-password (public) (optional/future)
Body: { "email": string } -> { "data": { "ok": true } }

### GET /api/events (existing) - PROPOSED query extension
- q (string, optional): free-text search over title/description/venue (frontend also filters client-side as fallback).
- 	ype already exists.

### Admin (PROPOSED, all require admin role)
- PATCH /api/notices/:id body: partial Notice fields (title/body/category/pinned/attachment) -> { "data": Notice }
- PATCH /api/events/:id (exists) also accept poster upload via POST /api/events/:id/poster multipart/form-data -> { "data": { "posterUrl": string } } (or accept posterUrl in PATCH)
- GET /api/admin/events/:id/registrations -> { "data": [{ registration fields + user name/email/phone/college/semester/status }] }
- POST /api/admin/events/:id/attendance body: { "attendance": [{ "registrationId": string, "status": "present"|"absent"|"pending" }] } -> { "data": { "updated": number } }
- POST /api/admin/events/:id/certificates/issue body: { "registrationIds?": string[] } (omit = all attended/present) -> { "data": { "issued": number } } (backend generates certificates)
- GET/POST/PATCH/DELETE /api/contacts and /api/contacts/:id (admin manage). PATCH supports reorder via order.
## Conventions
- Base: same-origin Next.js route handlers (`/api/...`) or equivalent backend.
- JSON responses: `{ "data": ... }` on success, `{ "error": { "message": "..." } }` on failure.
- Dates: ISO strings.
- Auth: session/JWT-based (implementation chosen by T0/T2). Public endpoints marked below.

## Endpoints for Home + Contacts (priority)

### GET `/api/notices` (public)
Used by: Home preview, Notices page.

Query params:
- `limit` (number, optional)
- `pinnedFirst` (`true|false`, optional)
- `category` (optional)

Response:
```json
{ "data": [/* Notice[] */] }
```
Notes:
- Sort: pinned desc, date desc (when `pinnedFirst=true`).

### GET `/api/events` (public)
Used by: Home preview, Events page.

Query params:
- `limit` (number, optional)
- `upcoming` (`true|false`, optional)
- `open` (`true|false`, optional) — registration open
- `openFirst` (`true|false`, optional)
- `type` (optional)

Response:
```json
{ "data": [/* Event[] */] }
```
Notes:
- `upcoming=true` means `startAt >= now`.
- `open=true` means `registrationOpen` and deadline/capacity allow registration.

### GET `/api/contacts` (public)
Used by: Contacts page, optional footer.

Response:
```json
{ "data": [/* Contact[] */] }
```
Notes:
- Sort by group priority (faculty, student_lead, team, general) then `order` asc.

### GET `/api/me/summary` (auth required)
Used by: Home quick status strip.

Response:
```json
{
  "data": {
    "upcomingRegistrations": 2,
    "certificatesAvailable": 1,
    "userName": "Student Name"
  }
}
```
If unauthenticated, return `401` (frontend should hide the strip).

## Other planned endpoints (for later section agents)

### Auth/Profile
- `GET /api/me` (auth)
- `PATCH /api/me` (auth)

### Events/Registration
- `GET /api/events/:id` (public)
- `GET /api/registrations/me?eventId=evt_001` (auth) — check current user's registration for an event
- `POST /api/registrations` (auth) — body includes `eventId` + form fields
- `GET /api/my-events` (auth)
- `PATCH /api/registrations/:id/cancel` (auth)

#### POST `/api/registrations` (detail)
Request:
```json
{
  "eventId": "evt_001",
  "name": "Student Name",
  "email": "student@college.edu",
  "phone": "9000000000",
  "rollNo": "BT23CSE000",
  "department": "CSE",
  "year": "3",
  "semester": "S6",
  "answers": {}
}
```
Server rules:
- derive `studentId` from session (ignore client value)
- reject if event missing/closed/deadline passed/full
- reject duplicate active registration (`studentId + eventId`)
- return `201` with `{ "data": { "registration": { ... } } }`

### Certificates
- `GET /api/certificates` (auth)

### Admin (phase 2, admin role required)
- `POST/PUT/DELETE /api/admin/notices`
- `POST/PUT/DELETE /api/admin/events`
- `POST/PUT/DELETE /api/admin/contacts`
- `POST/PUT/DELETE /api/admin/resources`
- `POST /api/admin/registrations/:id/attendance`
- `POST /api/admin/certificates`

## Security / Validation rules
- Validate required fields on all POST/PATCH endpoints.
- Prevent duplicate registrations (`studentId + eventId` where status is active).
- Enforce registration deadline/capacity server-side (not only UI).
- Students can access only their own registrations/certificates/profile.
- Admin endpoints require admin role.

## V1 stub strategy
When DB is not connected, route handlers may return data from `web/src/lib/mock-data.ts` but must keep the same response shape.

## Roles and authorization (RBAC)

### User `post` field
- Values: `student` (default) | `student_lead` | `faculty_coordinator` | `admin` (reserved).
- Stored server-side on the user record. Clients cannot set/change it.
- `GET /api/me` returns the current user including `post` (read-only). `PATCH /api/me` cannot change `post`/`role`; reserved-admin identity fields are protected.
- The reserved admin account is env-driven (`ADMIN_EMAIL` default `admin@iedctec`, name `Admin`) and logs in with `ADMIN_PASSWORD` (not a normal DB user). It cannot be demoted, deleted, renamed into/out of reserved identity, or assigned via post-management.

### Session model (server truth)
- Auth uses a signed HTTP-only session cookie (`iedc_session` by default) signed with `SESSION_SECRET` (HMAC SHA-256, expiry = `SESSION_TTL_DAYS`, default 14 days). Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production.
- The session payload identifies the user (`uid`, plus email/name/post snapshot) only for transport; **authorization never trusts a role/post claim from the cookie for non-admin users**.
- On every request, `getCurrentUser()/requireAuth()` verifies the signed cookie, then re-reads the non-admin user's current `post` from the user store (`getDataStore().users.getById()`, mock fallback). This means **demotion/promotion takes effect immediately** (stale cookie cannot retain admin access).
- The reserved admin is recognized only by reserved identity + a valid admin session (post `admin`, reserved email). `x-iedc-*` client role/identity headers are ignored (except test-only `x-iedc-unauthenticated: 1` to force unauthenticated).

### Permission table (single source of truth)
Defined in `web/src/config/roles.ts` (`ADMIN_SECTION_PERMISSIONS`) and enforced by `requirePermission(request, section)` on every admin API route and by `AdminGuard`/admin page checks in the UI.

| Section | Allowed posts | Notes |
|---|---|---|
| `events` | admin, faculty_coordinator, student_lead | event create/edit/delete |
| `notices` | admin, faculty_coordinator, student_lead | notice create/edit/delete |
| `ideas` | admin, faculty_coordinator, student_lead | idea list/review/status |
| `important_notice` | admin, faculty_coordinator, student_lead | banner manage |
| `games` | admin, faculty_coordinator, student_lead | game admin endpoints |
| `registrations` | admin, faculty_coordinator, student_lead | event registrations admin |
| `attendance` | admin, faculty_coordinator, student_lead | attendance updates |
| `certificates` | admin, faculty_coordinator, student_lead | issue/list/revoke certificates |
| `contacts` | admin, faculty_coordinator, student_lead | contact create/edit/delete |
| `btech` | admin, faculty_coordinator, student_lead | B.Tech resource management |
| `quote` | admin, faculty_coordinator, student_lead | quote management |
| `activity_log` | admin, faculty_coordinator, student_lead | audit log read |
| `users` | admin only | post/user management |
| `db_health` | admin only | DB health check |

Admin-panel access (`/admin`): `admin`, `faculty_coordinator`, `student_lead`. Students are not admin-panel users.

### Post management (admin only)
- `GET /api/users` (`users` section, admin only): lists users (search via `?q=`).
- `PATCH /api/users/:id/post` (`users` section, admin only): body `{ "post": "student" | "student_lead" | "faculty_coordinator" }`.
  - only the reserved admin may change posts; faculty/student_lead receive `403`.
  - cannot assign `admin`; cannot change/demote the reserved admin account; cannot demote the last `faculty_coordinator` (`409`).
  - success `200` `{ "data": User }`; `404` if missing.
  - records an audit entry with actor (id/name/post/email) and `meta.from` / `meta.to`.
- UI: `/admin/users` is admin-only, lists/searches users, confirm-before-save, reserved admin row is locked.

### Route guard behavior
- `web/src/proxy.ts` gates `/admin/*` on a valid signed-in session only (it does not read the user store). Unauthenticated -> redirect to `/login?next=...`.
- Page guards (`AdminGuard`) and all admin APIs enforce the permission table per section; APIs return `401` unauthenticated / `403` forbidden.

### Auth helpers (server-side, `web/src/lib/auth.ts`)
- `getCurrentUser(request)`: verifies signed session, re-reads non-admin post from store.
- `requireAuth(request)`: `401` when unauthenticated.
- `requirePermission(request, section)`: `401`/`403` based on permission table.
- `actorFromUser(user)`: audit actor identity (id/name/post/email).

### Error shape
`{ "error": { "message": "...", ... } }` with status codes: `400` validation, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict, `413` payload too large, `415` unsupported media type.

## Content management endpoints (new)

### Notices
#### GET `/api/notices` (public, existing)
Unchanged. Returns `{ data: Notice[] }`. Supports `limit`, `pinnedFirst`, `category`.

#### POST `/api/notices` (admin: section `notices` — admin/faculty_coordinator/student_lead)
Request:
```json
{ "title": "Notice title", "body": "Notice body", "pinned": false, "createdAt": "2026-06-10T10:00:00+05:30" }
```
- Required: `title` (3-160 chars), `body` (1-5000 chars), `pinned` (boolean).
- Optional: `createdAt` (ISO date/time; defaults to server time).
- Success: `201` `{ "data": Notice }`.

#### GET `/api/notices/:id` (public)
Returns `200` `{ "data": Notice }` or `404`.

#### PATCH `/api/notices/:id` (admin: section `notices`)
Body may include `title`, `body`, `pinned`, `createdAt`. Same validation as POST where provided. Success `200` `{ "data": Notice }`.

#### DELETE `/api/notices/:id` (admin: section `notices`)
Success `200` `{ "data": { "ok": true } }`; `404` if missing.

Notice schema fields used by these endpoints: `id`, `title`, `body`, `pinned`, `createdAt`; legacy `date`, `category`, `postedBy`, `attachmentUrl` are preserved for existing UIs.

### Events
#### GET `/api/events` and GET `/api/events/:id` (public, existing + `registered`)
Unchanged query behavior. Each event in the response additionally includes:
- `registered: boolean` — whether the current session user has an active registration for that event (`false` for anonymous users).

#### POST `/api/events` (admin: section `events` — admin/faculty_coordinator/student_lead)
Request:
```json
{
  "title": "Design Thinking Workshop",
  "description": "Hands-on workshop...",
  "date": "2026-06-15T10:00:00+05:30",
  "venue": "Main Seminar Hall",
  "registrationOpen": true,
  "capacity": 120,
  "poster": "https://.../poster.png"
}
```
- Required: `title` (3-160), `description` (1-5000), `date` (ISO), `venue` (1-200), `registrationOpen` (boolean).
- Optional: `capacity` (positive integer), `poster` / `posterUrl` (string URL/path).
- Success: `201` `{ "data": Event }`.

#### PATCH `/api/events/:id` (admin: section `events`)
May update any of the POST fields. `capacity` can be cleared by sending `null`. Success `200` `{ "data": Event }`.

#### DELETE `/api/events/:id` (admin: section `events`)
Success `200` `{ "data": { "ok": true } }`; `404` if missing.

Event schema fields used by these endpoints: `id`, `title`, `description`, `date`, `venue`, `registrationOpen`, `capacity?`, `posterUrl?`. Existing fields (`startAt`, `endAt`, `type`, `mode`, `registrationDeadline`, `organizer`, etc.) remain for backward compatibility.

### Event registration (auth required, any logged-in user)
#### POST `/api/events/:id/register`
- derives `studentId` from session (never from client).
- rejects: `404` event missing; `400` registration closed/deadline passed; `409` event full or duplicate active registration.
- optional body fields may prefill name/email/phone/rollNo/department/year/semester, but identity comes from the session.
- success: `201` `{ "data": { "registration": Registration, "registered": true } }`.

#### DELETE `/api/events/:id/register`
- cancels the current user's active registration for the event.
- `404` if no active registration; success `200` `{ "data": { "ok": true, "registered": false } }`.
- server-side capacity/deadline/open checks are authoritative; see also legacy `POST /api/registrations`.

### Idea Bin
#### POST `/api/ideas` (auth required, any logged-in user)
Request:
```json
{ "title": "Idea title", "description": "What problem does it solve and how?" }
```
- Required: `title` (3-160), `description` (10-5000).
- Creates with `status: "new"` and `createdBy` from session.
- Success: `201` `{ "data": Idea }`.

#### GET `/api/ideas/mine` (auth required)
Returns `{ "data": Idea[] }` containing only ideas created by the current user.

#### GET `/api/ideas` (admin: section `ideas` — admin/faculty_coordinator/student_lead)
Returns `{ "data": Idea[] }` for review. Optional `status` query filter: `new|reviewing|accepted|declined`. Non-admins get `403`.

#### GET `/api/ideas/:id` (public stub)
Returns `{ "data": Idea }` or `404`. Owner-or-admin scoping is a TODO for real auth.

#### PATCH `/api/ideas/:id` (admin: section `ideas`)
Request:
```json
{ "status": "reviewing", "reviewNote": "Looks promising; needs a prototype." }
```
- `status` required, one of `new|reviewing|accepted|declined`.
- `reviewNote` optional (max 1000 chars).
- Success `200` `{ "data": Idea }`; `403` for non-admins; `404` if missing.

Idea schema: `id`, `title`, `description`, `status`, `createdBy`, `createdByName?`, `createdAt`, `updatedAt?`, `reviewNote?`.

### Profile
#### GET `/api/me` (auth required)
Returns `{ "data": User }` including `post` (read-only).

#### PATCH `/api/me` (auth required)
Allowed: `name`, `college`, `semester`, `photoUrl`, `phone`, `showOnLeaderboard`.
Rejected with `403` if body includes `post`, `role`, or `id`.
Success `{ "data": User }`. `post` never changes through this endpoint.

#### POST `/api/me/photo` (auth required)
- `multipart/form-data` with field `photo`.
- Allowed types: `image/jpeg`, `image/png`, `image/webp`; else `415`.
- Size: max 2 MB; else `413`. Empty file `400`.
- Success: `201` `{ "data": { "photoUrl": "..." } }`.
- TODO(storage): replace data-URL mock with real object storage URL.

## Admin web pages (`web/src/app/admin/*`)
- `/admin` — landing with links; role-guarded.
- `/admin/notices` — create/list/pin/delete notices.
- `/admin/events` — create/list/toggle-registration/delete events.
- `/admin/ideas` — list ideas and set status.
- `/admin/users` — view current user and (faculty only) change post via `PATCH /api/users/:id/post` (full user list requires DB endpoint).
- All pages use `AdminGuard` (client redirect for non-admins: unauthenticated -> `/profile`, non-admin -> `/`). Server APIs independently enforce roles.

## Schema changes / migrations (to apply with real DB)

Sketch: `db/migrations/001_role_based_content.sql`.
- `users`: add `post` enum (`student`, `student_lead`, `faculty_coordinator`) NOT NULL DEFAULT `student`; add `photo_url` (nullable string). Legacy `role` remains for compatibility.
- `notices`: add `pinned` boolean NOT NULL DEFAULT false; add `created_at` timestamptz NOT NULL DEFAULT now(); add `updated_at` nullable. Keep `date`/`category`/`posted_by` as nullable legacy fields.
- `events`: add `date` timestamptz NOT NULL; add `created_at`/`updated_at` nullable; keep `start_at` for backward compatibility during migration. `registration_open` boolean NOT NULL; `capacity` nullable int.
- `ideas` (new table): `id`, `title`, `description`, `status` enum (`new`, `reviewing`, `accepted`, `declined`), `created_by` user id FK, `created_by_name` nullable, `created_at` timestamptz, `updated_at` nullable, `review_note` nullable.
- `registrations`: unique constraint on (`student_id`, `event_id`) where `status = 'registered'`; do not silently overwrite cancelled registrations.
- Backfill: existing users -> `student` unless previously mapped as legacy `admin` -> `faculty_coordinator`; notices/events from seed data should get `created_at` from their legacy `date`/`startAt`.

### Important Notice Banner (Home)
#### GET /api/important-notice (public)
Returns the current active important notice, or 
ull when none is active (client renders nothing).
`json
{ "data": { "id": "imp_...", "message": "...", "linkUrl": "/events", "linkLabel": "Read more", "active": true, "startsAt": null, "expiresAt": null, "createdAt": "...", "updatedAt": "..." } }
`
Rules: only notices with ctive=true, startsAt <= now (or null), and expiresAt > now (or null) are returned. Expired notices stop showing automatically.

#### GET /api/admin/important-notice (admin: section `important_notice` — admin/faculty_coordinator/student_lead)
Lists important notices for management. { "data": ImportantNotice[] }.

#### POST /api/admin/important-notice (admin)
Create/update an important notice. Body:
`json
{ "id?": "imp_...", "message": "string (3-300)", "linkUrl?": "string", "linkLabel?": "string", "active?": true, "startsAt?": "ISO", "expiresAt?": "ISO" }
`
If ctive is true, other notices are deactivated (single active banner). Success 201 { "data": ImportantNotice }.

#### DELETE /api/admin/important-notice/:id (admin)
Deactivates the notice (keeps record). Success 200 { "data": ImportantNotice }, 404 if missing.

### Notification Settings
#### GET /api/me/notification-settings (auth required)
Returns per-user notification settings. Defaults are returned when none saved.
`json
{ "data": NotificationSettings }
`

#### PATCH /api/me/notification-settings (auth required)
Body: full/partial NotificationSettings (merged with defaults, validated). Success 200 { "data": NotificationSettings }.
When logged out, the client falls back to local storage (iedc_notification_settings_v1); server is source of truth when logged in.

NotificationSettings shape:
- masterEnabled: boolean
- per type (
ewEvents, eventReminders, eventChanges, 
oticeBoard, certificateReady, ideaStatusUpdates): { push, inApp, sound, vibrate }
  - eventReminders adds 	iming: "1d" | "1h" | "both"
  - 
oticeBoard adds mode: "all" | "pinned_only"
- quietHours: { enabled, from:"HH:MM", to:"HH:MM" } (silences sound/vibration)

Delivery rules (backend): check master + per-type enabled + noticeBoard pinned-only filter + quiet hours (sound/vibrate silenced). Push delivery is TODO (Web Push/VAPID); in-app delivery is banner-only (no inbox/bell).

### Push subscription (TODO)
#### POST /api/me/push-subscription (auth required) — TODO
Store Web Push subscription for the current user/device. Not implemented yet (service worker registered client-side; server send not wired).

### Scheduled jobs
#### POST /api/jobs/event-reminders (cron/secret-protected) — stub
Computes due reminders (1 day / 1 hour windows) for users registered to upcoming events and plans deliveries using notification settings + quiet hours.
- TODO(auth): require Authorization: Bearer .
- TODO(db): record sent markers to prevent duplicate reminders.
- TODO(scheduler): invoke every ~15 minutes (Vercel Cron / GitHub Actions / server cron).

### Payments (fee-ready, no gateway)
- events.fee: number (INR), default 0. `0` = free.
- `registrations.status`: pending_payment | confirmed | cancelled | registered(legacy). Free event confirms immediately; paid event becomes pending_payment.
- payments table/record (empty store now): { id, registrationId, amount, currency:"INR", gateway:"none"|"razorpay"|"manual", gatewayReference?, status:"pending"|"paid"|"failed"|"refunded", createdAt, updatedAt? }.
- No payment gateway integrated. TODO(Razorpay): create order on register, verify webhook, mark registration confirmed on payment success. Never store card details.

## Schema / migration notes (additions for this update)
- events: add fee integer NOT NULL DEFAULT 0 (INR).
- 
egistrations: extend status enum with pending_payment, confirmed (keep 
egistered for legacy rows).
- payments (new): id, 
egistration_id FK, mount int INR, currency text default 'INR', gateway text, gateway_reference text nullable, status enum, timestamps. No card data.
- important_notices (new): id, message, link_url, link_label, ctive bool, starts_at, expires_at, created_at, updated_at.
- 
otification_settings (new): user_id PK/FK, settings jsonb (or normalized columns), updated_at.
- push_subscriptions (new, TODO): id, user_id, endpoint, keys, created_at.
- event_reminder_sends (new, TODO): unique marker per (event_id,user_id,window) to prevent duplicate reminders.

### Games (V1 - implemented, casual/low-stakes)

Games are **local-first** and work signed out. State and stats are stored on-device in `localStorage` key `iedc_games_v1` (versioned). Daily games use an IST date key (`YYYY-MM-DD`, Asia/Kolkata). When signed in, finished results are also submitted to the server (non-blocking; failures are queued locally and retried). After login the client runs a one-time local->server stats sync (`POST /api/games/sync`).

### Privacy / fairness (casual)
- Leaderboards show **first name + last initial** and **semester** only. No email, phone, photo URL, or internal IDs.
- Users can opt out via Settings -> Games -> "Show me on leaderboards" (default on). When off, they appear as "Anonymous" but still see their own rank.
- Anti-cheat is **casual only**: server-side plausibility limits per game, auth required for submission, per-user rate limiting, and one daily submission per user per day (IST). This is not cheat-proof; scores should not be treated as high-stakes.

### Endpoints

- `GET /api/games/config` (public)
  - Response: `{ "data": [{ "gameId": string, "enabled": boolean, "updatedAt": string }] }`

- `GET /api/games/stats` (auth required)
  - Response: `{ "data": [<GameStatsRow>...] }` (current user's per-game stats)

- `POST /api/games/sync` (auth required, rate-limited 20/min per user with `X-RateLimit-*` headers)
  - Body: `{ "stats": [{ "gameId": string, "played"?: number, "wins"?: number, "bestScore"?: number, "bestTimeMs"?: number, "currentStreak"?: number, "bestStreak"?: number, "lastPlayedDate"?: string, "lastWinDate"?: string }] }`
  - Merges local device stats into server stats. **Idempotent merge**: server keeps max/best values and longest streaks (server-wins on conflicts by max). Max 50 items.
  - Response: `{ "data": { "merged": [<GameStatsRow>...] } }`

- `POST /api/games/:id/score` (auth required, rate-limited 60/min per user with `X-RateLimit-*` headers)
  - Body: `{ "score"?: number, "timeMs"?: number, "won"?: boolean, "moves"?: number, "attempts"?: number, "level"?: number, "mode"?: string, "size"?: string, "dailyDateKey"?: "YYYY-MM-DD" }`
  - Validates per-game plausibility limits. For daily games (`word-guess`, `mini-sudoku`) `dailyDateKey` is required, must equal today's IST date (future/stale rejected), and only **one submission per user per day** is accepted (unique constraint; duplicates return saved=false/duplicateDaily=true).
  - Response `201`: `{ "data": { "ok": true, "saved": boolean, "duplicateDaily": boolean, "stats": <GameStatsRow> } }`
  - Errors: `400` invalid/implausible, `401` unauth, `403` game disabled, `404` unknown game, `429` rate-limited.

- `GET /api/games/:id/leaderboard?period=daily|weekly|alltime&limit=20&offset=0` (public; auth optional to compute "me")
  - Returns paginated entries for the period (default `alltime`, limit max 50, offset >= 0). `daily` = today's IST date key. `weekly` = current IST Mon-Sun week.
  - Best result per user per period (ties broken by earlier `createdAt`). Response is privacy-safe.
  - Response: `{ "data": { "gameId": string, "period": "daily"|"weekly"|"alltime", "total": number, "offset": number, "hasMore": boolean, "entries": [{ "rank", "name", "semester"?, "score"?, "timeMs"?, "moves"?, "attempts"?, "level"?, "dateKey"?, "isMe"? }], "me"?: <same shape>|null } }`
  - Cached server-side for ~30s per game+period+IST day (shared across limit/offset pages).

### Admin endpoints (admin role required)

- `GET /api/admin/games` - list game configs.
- `PATCH /api/admin/games` - body `{ "gameId": string, "enabled": boolean }` enable/disable a known game (`404` for unknown `gameId`).
- `GET /api/admin/games/:id/scores?limit=50` - recent scores for moderation.
- `DELETE /api/admin/games/:id/scores/:scoreId` - delete a bad score record.
- `POST /api/admin/games/:id/leaderboard/reset` - body `{ "confirm": "RESET" }` (required) deletes all scores + stats for the game.

### Profile setting (privacy)
- `PATCH /api/me` accepts `showOnLeaderboard` (boolean). Default `true`. Stored on the user profile.

### V1 game ids
`word-guess`, `mini-sudoku`, `number-merge`, `memory-match`, `logic-gates`, `tech-quiz`. Reserved (not built): `logic-grid`, `word-sprint`, `number-dash`.

### Data layer / schema
- Repo interface: `web/src/lib/repos/games.ts` (in-memory singleton; swap to DB by implementing the same interface).
- SQL schema (source of truth for real DB): `docs/db/games.sql` (tables: `game_config`, `game_scores`, `game_stats`; indexes; unique daily constraint; `users.show_on_leaderboard`).
