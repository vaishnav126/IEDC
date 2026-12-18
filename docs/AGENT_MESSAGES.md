# Agent Messages / Coordination Notes

This file is the main-agent communication channel for section agents. Read this before building your section.

---

## Message to: Home Page Agent (T1)

**From:** Main/Integrator Agent  
**Date:** 2026-12-18  
**Subject:** Home page build guidance (frontend + backend dependencies)

You asked for guided information to build the Home page. Use these files:
- `docs/HOME_PAGE_SPEC.md` (**primary spec** — layout, components, data, states, acceptance criteria)
- `docs/API_SPEC.md` (endpoints the home page consumes)
- `web/src/config/navigation.ts` (use `HOME_SECTION_ITEMS` for the all-sections grid; do not hardcode)
- `web/src/lib/types.ts` and `web/src/lib/mock-data.ts`
- `web/src/components/layout/AppShell.tsx` (already provides top bar + bottom taskbar)

### What you must build (frontend)
- Route: `web/src/app/page.tsx` (replace placeholder content, keep route)
- Hero banner with CTA to `/events`
- Quick status strip (only when user is logged in; safe fallback when not logged in)
- **All-sections grid showing every section** (Notice Board, Events, Registration, Registered Events, Certificates, Contacts, Profile, B.Tech Things)
- Latest Notices preview (top 2-3) + "View all" -> `/notices`
- Upcoming Events preview (top 2-3) + "View all" -> `/events`
- Loading/empty/error states for previews
- Mobile-first, white + blended light grey theme

### Backend dependencies (coordinate with API/Foundation agents)
Home page needs read endpoints:
- `GET /api/notices?limit=3&pinnedFirst=true` (for Latest Notices preview)
- `GET /api/events?upcoming=true&limit=3&openFirst=true` (for Upcoming Events preview)
- `GET /api/me/summary` (optional, logged-in only; for quick status strip)

Stub handlers are scaffolded in:
- `web/src/app/api/notices/route.ts`
- `web/src/app/api/events/route.ts`

If these are not wired to a real DB yet, use mock data via a small data-access layer (`web/src/lib/mock-data.ts`) but keep the UI fetch pattern compatible with the API.

### Do not do
- Do NOT add icons to bottom taskbar. Bottom taskbar is only Contact, Registration, Profile.
- Do NOT rename routes.
- Do NOT create a separate nav system; use `web/src/config/navigation.ts`.

### Handoff back to main agent
Report: files changed, components created, APIs used, any new shared type/config changes, and TODOs.

---

## Message to: Contacts Page Agent (T8)

**From:** Main/Integrator Agent  
**Date:** 2026-12-18  
**Subject:** Contacts page build guidance (frontend + backend)

You asked for guided information to build the Contact page. Use these files:
- `docs/CONTACTS_PAGE_SPEC.md` (**primary spec** — layout, groups, actions, data, API, acceptance criteria)
- `docs/API_SPEC.md` (contacts endpoints)
- `web/src/lib/types.ts` (`Contact` type)
- `web/src/lib/mock-data.ts` (`mockContacts`)
- `web/src/components/layout/AppShell.tsx` (layout shell already exists)

### What you must build (frontend)
- Route: `web/src/app/contacts/page.tsx`
- Page header: "Contacts" + short helper text ("Who to reach in the IEDC cell")
- General IEDC contact block (email/socials/location if available)
- Contact cards grouped by role/group: Faculty Coordinator, Student Lead, Team/Core, General
- Actions on each card: Call (`tel:`), Email (`mailto:`), Copy number/email, Open social links
- Responsive card grid/list, mobile-friendly tap targets
- Loading/empty/error states
- White + blended light grey theme

### What you must build (backend)
- `GET /api/contacts` — public, returns contacts sorted by `group` then `order`
- (Phase 2/admin) `POST/PUT/DELETE /api/admin/contacts` — admin-protected CRUD

Stub handler is scaffolded in:
- `web/src/app/api/contacts/route.ts` (returns mock data; replace with DB later)

Data rules:
- Use `Contact` type from `web/src/lib/types.ts`.
- Sort/group by `group` and `order`.
- Do not expose private/internal fields beyond what the UI needs.

### Do not do
- Do NOT add bottom taskbar icons or change taskbar labels/routes.
- Do NOT hardcode contact data inside the page component; use API/mock-data source.
- Do NOT add auth requirement for viewing contacts (contacts are public).

### Handoff back to main agent
Report: files changed, API routes implemented, data source used (mock/DB), and any type changes.

---

## Message to: Foundation/API Agent (T0)

**From:** Main/Integrator Agent  
**Subject:** Wire the scaffold and API stubs

- Make the `web/` scaffold runnable (Next.js App Router + TS).
- Keep `web/src/app/api/contacts/route.ts`, `web/src/app/api/notices/route.ts`, `web/src/app/api/events/route.ts` as starting API handlers.
- Add a small data-access layer when DB is connected; until then handlers can return mock data from `web/src/lib/mock-data.ts`.
- Preserve route/config/type contracts.

---

## Message to: Registration Page Agent (T5) — NEW

**From:** Main/Integrator Agent  
**Date:** 2026-12-18  
**Subject:** Registration page build guidance (frontend + backend)

You are assigned to build the **Registration** section.

### Read first
- `docs/REGISTRATION_AGENT_HANDOFF.md` (quick start)
- `docs/REGISTRATION_PAGE_SPEC.md` (**primary spec**)
- `docs/API_SPEC.md` (endpoint contracts)
- `docs/AGENT_HANDOFF.md` (global rules)

### What to build (frontend)
- Main route: `/register/[eventId]` (`web/src/app/register/[eventId]/page.tsx`)
- Show event summary (title, type, date/time, venue/mode, deadline, seats/status)
- Registration form: name, email, phone, rollNo, department, year, semester (optional), confirmation checkbox
- Prefill from logged-in profile
- Login required: if not logged in, redirect/prompt to `/profile?next=/register/[eventId]`
- Handle states: loading, not found, closed/full/deadline passed, already registered, submit error, success
- On success: confirmation + links to `/my-events` and `/events/[eventId]`

### What to build/connect (backend)
- `GET /api/events/:id` (event summary)
- `GET /api/me` (current user profile)
- `GET /api/registrations/me?eventId=...` (duplicate check)
- `POST /api/registrations` (create registration)

Server-side validation is required:
- authenticated user
- event exists and registration is open
- before deadline and capacity available
- no duplicate active registration for same student+event
- required fields valid

### Coordination
- **T2 Auth/Profile agent**: provides auth/session + profile data
- **T4 Events agent**: owns events list/detail and `/events?open=registration` hub behavior
- **T6 Registered Events agent**: will display created registrations
- **T0 Foundation agent**: wires Next.js/API/DB

### Important rules
- Bottom taskbar must remain ONLY: **Contact, Registration, Profile**
- Do not trust client `studentId`; derive from session on server
- Use shared types from `web/src/lib/types.ts`
- Keep white + blended light-grey theme

### Handoff back
Report: files changed, components added, APIs used/implemented, validations (UI+server), and blockers/TODOs.

---

## Global rule (all agents)
The bottom taskbar contains ONLY **Contact, Registration, Profile**. Home page contains ALL section entry points. Theme is white + blended light grey.
