# Registration Page Spec (T5) — Detailed Build Guide

This is the implementation guide for the Registration section agent.

## 1. Purpose
The Registration page lets a student sign up for a specific IEDC event quickly and safely. It must prevent invalid/duplicate registrations and give clear confirmation.

## 2. Routes / File Ownership
Primary route (form):
- `/register/[eventId]`
- File: `web/src/app/register/[eventId]/page.tsx`

Related route (registration hub/entry from bottom taskbar):
- `/events?open=registration` (handled by Events page; bottom taskbar already points here)
- File owner: Events agent (`web/src/app/events/page.tsx`) but Registration agent must coordinate

Recommended components:
- `web/src/components/registration/RegistrationForm.tsx`
- `web/src/components/registration/EventSummaryCard.tsx`
- `web/src/components/registration/RegistrationStatusCard.tsx` (success/already-registered/closed)

## 3. User Flow
1. Student taps **Registration** in bottom taskbar -> goes to `/events?open=registration` (open events list).
2. Student selects an event and taps Register -> `/register/[eventId]`.
3. If not logged in -> redirect to `/profile?next=/register/[eventId]` (or show login prompt).
4. Page loads event details + current user's profile.
5. Form is prefilled with profile data.
6. Student fills remaining fields and submits.
7. Backend validates (auth, event exists, open, deadline, capacity, duplicate).
8. Success: show confirmation screen/state and link to `/my-events` and event details.

## 4. Page Structure (UI)

### A. Page header
- Title: `Event Registration`
- Subtitle: `Sign up for this IEDC event`

### B. Event summary card (top)
Show selected event context before the form:
- Event title
- Type badge (Workshop/Hackathon/etc.)
- Date/time
- Venue + mode
- Registration deadline
- Seats left/capacity (if available)
- Status badge: Open / Closed / Full / Deadline passed

Data source: `GET /api/events/:id`

### C. Registration form
Prefill from logged-in user profile where possible.

**Fields (v1):**
- Full name (required)
- Email (required, read-only recommended)
- Phone number (required)
- Roll number / College ID (required)
- Department (required)
- Year (required)
- Semester (optional)
- Event-specific questions (optional, dynamic from event config later; v1 can omit)
- Confirmation checkbox: "I confirm the details are correct" (required)

**UX rules:**
- Clear labels and inline validation errors
- Disable submit while submitting
- Show helpful error message on failure
- Mobile-friendly inputs (44px height touch targets)

### D. States (must handle)
- **Loading:** event/profile loading skeleton
- **Not logged in:** prompt to login and return to registration page
- **Event not found:** friendly not-found message + link to events
- **Registration closed/full/deadline passed:** hide/disable form, show reason + "Browse other events"
- **Already registered:** show "You're already registered" + registration details + link to My Events
- **Success:** confirmation card ("Registration successful") with event name/date and next actions
- **Submit error:** keep entered values, show error banner/toast

## 5. Data & Contracts

### Types (use shared)
From `web/src/lib/types.ts`:
- `Event`
- `Registration`
- `User`

### Registration payload (frontend -> backend)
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
  "answers": { "q1": "..." }
}
```

`studentId` should be taken from the authenticated session on the server (do not trust client-sent studentId).

### Registration record (stored)
```json
{
  "id": "reg_...",
  "eventId": "evt_001",
  "studentId": "stu_001",
  "name": "...",
  "email": "...",
  "phone": "...",
  "rollNo": "...",
  "department": "...",
  "year": "3",
  "semester": "S6",
  "answers": {},
  "status": "registered",
  "attendance": "pending",
  "registeredAt": "2026-..."
}
```

## 6. Backend / API Integration

### Required endpoints
- `GET /api/events/:id` (public) — fetch event summary/details for registration page
- `GET /api/me` (auth) — fetch logged-in profile for prefill
- `GET /api/registrations/me?eventId=evt_001` (auth) — check if already registered for this event
- `POST /api/registrations` (auth) — create registration

### POST `/api/registrations` validation rules (server-side, required)
- user is authenticated
- event exists
- `registrationOpen === true`
- `now <= registrationDeadline`
- capacity not exceeded (`registeredCount < capacity` when capacity exists)
- no active duplicate for same `studentId + eventId`
- required fields present and valid (email/phone basic format)

### POST success response
```json
{ "data": { "registration": { /* Registration */ }, "message": "Registration successful" } }
```

### POST error responses
- `401` not logged in
- `404` event not found
- `409` already registered / capacity full
- `400` invalid form / deadline passed / registration closed

Error shape:
```json
{ "error": { "message": "You are already registered for this event." } }
```

## 7. Frontend Implementation Notes

### Suggested approach
- Use a client component for the form (`"use client"`) if using Next.js App Router.
- Load event + profile on server where possible; pass to form component.
- If auth is not ready yet, keep a clear TODO and support mock current user (`mockUser`) behind a dev flag.

### Duplicate prevention (UI + server)
- UI: check existing registration and disable form if found
- Server: enforce unique constraint/rule on (`studentId`, `eventId`, active status)

### Capacity/deadline behavior
- Compute using shared helper `isRegistrationOpen()` from `web/src/lib/utils.ts` for UI.
- Server must re-check at submit time (source of truth).

### After successful registration
Show confirmation card with:
- "Registration successful"
- event name/date
- buttons: `Go to My Events` (`/my-events`), `View Event` (`/events/[id]`)

## 8. Security / Privacy
- Never expose other students' registrations.
- Use server session identity for `studentId`.
- Validate/sanitize inputs server-side.
- Rate-limit registration endpoint if possible (phase 2).

## 9. Acceptance Criteria (done when)
- `/register/[eventId]` loads event summary and registration form
- Form prefill works for logged-in user
- Unauthenticated user is prompted/redirected to login
- Duplicate registration is blocked (UI and API)
- Closed/deadline/capacity cases are handled clearly
- Successful registration creates a record and shows confirmation
- Page is mobile-friendly and matches white/light-grey theme
- Bottom taskbar remains only Contact, Registration, Profile

## 10. Handoff Notes Template (return to main agent)
- Files changed:
- Components added:
- Routes/APIs implemented or consumed:
- Data fields used/added:
- Validation rules implemented (UI/server):
- Shared config/type changes (if any):
- TODOs/blockers (auth/db/events dependency):
