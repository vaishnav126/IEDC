# Registration Agent Handoff (T5)

This is the quick-start handoff for the **new Registration section agent**.

## Read first (in order)
1. `docs/AGENT_MESSAGES.md` (section: "Message to: Registration Page Agent (T5)")
2. `docs/REGISTRATION_PAGE_SPEC.md` (primary build spec)
3. `docs/API_SPEC.md` (registration/events/me endpoints)
4. `docs/AGENT_HANDOFF.md` (global rules)
5. `docs/DATA_CONTRACTS.md` / `web/src/lib/types.ts` (Registration/Event/User)

## Your mission
Build the **Event Registration** flow so students can sign up for an event from the IEDC web app.

## Scope (you own)
- `web/src/app/register/[eventId]/page.tsx` (main registration page)
- `web/src/components/registration/*` (recommended)
- `web/src/app/api/registrations/route.ts` (if implementing backend in this task)
- `web/src/app/api/events/[id]/route.ts` (if needed for event lookup; coordinate with Events/T0 agent)

## Dependencies / coordinate with other agents
- **T0 Foundation/API:** runnable Next.js setup, API wiring, DB/auth plumbing
- **T2 Auth/Profile:** login state + profile prefill (`/api/me`, auth guard/redirect)
- **T4 Events:** event detail data and registration-open behavior (`/api/events/:id`, `/events?open=registration` list)
- **T6 Registered Events:** consumes registrations you create (`/api/my-events`)

## Must-build features (v1)
- Event summary on registration page (title/date/venue/deadline/status)
- Registration form (name, email, phone, rollNo, department, year, semester optional)
- Prefill from logged-in profile
- Login required (redirect/prompt)
- Duplicate registration prevention (UI + server)
- Deadline/capacity/closed checks (UI + server)
- Success confirmation + links to `/my-events` and `/events/[id]`

## API contracts to use
- `GET /api/events/:id` (public)
- `GET /api/me` (auth)
- `GET /api/registrations/me?eventId=...` (auth)
- `POST /api/registrations` (auth)

See exact shapes in `docs/API_SPEC.md`.

## Non-negotiable rules
- Bottom taskbar stays ONLY: **Contact, Registration, Profile** (do not touch)
- Registration taskbar icon points to registration hub (`/events?open=registration`) — do not rename
- Theme: white + blended light grey
- Use shared types in `web/src/lib/types.ts`
- Do not trust client `studentId`; derive from session on server

## Definition of done
- `/register/[eventId]` works end-to-end for a logged-in user with mock/API data
- Invalid/duplicate/closed cases handled clearly
- Mobile-friendly UI
- Handoff report returned to main agent (files changed, APIs, validations, TODOs)
