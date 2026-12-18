# Agent Handoff Guide (READ FIRST)

This project is built by multiple section agents. The goal is consistency: every section should plug into the same app shell, routes, theme, and data contracts.

## Role of Main Agent (Integrator)
The main agent owns:
- shared docs (`docs/*`)
- shared config (`web/src/config/*`)
- shared types/contracts (`web/src/lib/types.ts`)
- shared layout shell (`web/src/components/layout/*`)
- route map and naming conventions

Section agents should **not** change these without a clear reason. If a change is needed, update the shared file and note it in the PR/summary.

## Non-Negotiable UI Rules
- Theme: white + blended light grey (see `docs/DESIGN_SYSTEM.md`).
- Mobile-first layout.
- Bottom taskbar contains **ONLY**: `Contact`, `Registration`, `Profile`.
- Home page contains entry points for **all** sections: Notice Board, Events, Registration, Registered Events, Certificates, Contacts, Profile, B.Tech Things.
- Keep page content padded so the fixed bottom taskbar does not overlap content.

## Route & Ownership Map
| Task | Agent focus | Primary files/routes | May reuse |
|---|---|---|---|
| T0 Foundation | App shell, theme, routing setup | `web/src/components/layout/*`, `web/src/config/*`, `web/src/styles/*`, app root layout | all shared |
| T1 Home | Home dashboard | `web/src/app/page.*`, home components | layout, types, mock data |
| T2 Auth/Profile | Login/profile | `/profile`, auth utilities | types, layout |
| T3 Notices | Notice board | `/notices` | layout, Notice type |
| T4 Events | Events list/detail | `/events`, `/events/[id]` | layout, Event type |
| T5 Registration | Event registration | `/register/[eventId]`, registration API/action | Event/User/Registration types |
| T6 Registered Events | Student joined events | `/my-events` | Registration/Event types |
| T7 Certificates | Certificate list/download | `/certificates` | Certificate/Registration types |
| T8 Contacts | Contact page | `/contacts` | Contact type |
| T9 B.Tech | Academic resources | `/btech` | BTechResource type |
| T10 Admin | Admin management | `/admin/*` | all types |

## Shared Contracts (use these)
- **Routes:** `web/src/config/navigation.ts` (single source of truth)
- **Types:** `web/src/lib/types.ts`
- **Mock/seed data:** `web/src/lib/mock-data.ts`
- **Theme tokens:** `web/src/config/theme.ts` and `web/src/styles/tokens.css`

If a section needs a new field, add it to `types.ts` (backward-compatible where possible) and document it.

## Data/State Conventions
- Use IDs as strings.
- Dates/times: ISO strings in data (`2026-05-10T09:30:00+05:30`); format for display in UI.
- Event registration state: derive from `registrationOpen`, `registrationDeadline`, `capacity`, and current registrations.
- Registration uniqueness: one registration per `studentId + eventId`.
- Student-owned data (profile, my events, certificates) must be filtered by logged-in student.
- Admin-only mutations must be protected (phase 2).

## UI Component Conventions
- Use card-based sections with light borders.
- Provide loading, empty, and error states for every list page.
- Use clear status badges: Open/Closed, Registered, Present/Absent, Available/Processing.
- Buttons: primary = accent, secondary = white/grey outline.
- Keep forms simple; prefill from profile when available.

## Bottom Taskbar Spec
Implementation reference: `web/src/components/layout/BottomTaskbar.tsx`.

Items (exactly 3):
```ts
Contact      -> /contacts
Registration -> /events?open=registration   (center, emphasized)
Profile      -> /profile
```

Behavior:
- fixed bottom on mobile
- active state for current route
- safe-area/padding so content is not hidden

## Page-Specific Guides (use these)
- **Home page:** `docs/HOME_PAGE_SPEC.md` (layout, components, data, API, acceptance criteria)
- **Contacts page:** `docs/CONTACTS_PAGE_SPEC.md` (layout, grouping, actions, API, acceptance criteria)
- **API contracts:** `docs/API_SPEC.md`
- **Agent coordination/messages:** `docs/AGENT_MESSAGES.md` (main agent instructions to section agents)

## How Section Agents Should Report Back
When finishing a section, include:
- files changed
- route(s) implemented
- data fields used/added
- any shared contract changes
- known TODOs / dependencies for next agent
