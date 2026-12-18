# Task Prompts for Section Agents

Use these as ready-made task briefs when assigning work to separate agents. Each agent should read `docs/AGENT_HANDOFF.md` first.

## Shared Rules (include in every task)
- Read `docs/AGENT_HANDOFF.md`, `docs/DESIGN_SYSTEM.md`, and `docs/DATA_CONTRACTS.md`.
- Use shared routes from `web/src/config/navigation.ts`.
- Use shared types from `web/src/lib/types.ts`.
- Keep theme white + blended light grey.
- Bottom taskbar must contain ONLY: Contact, Registration, Profile.
- Do not add extra bottom-nav icons.
- Add loading, empty, and error states for list/data pages.

---

## T0 - Foundation Agent (Project Setup)
**Goal:** Make the scaffold runnable.
- Initialize Next.js (App Router) + TypeScript + Tailwind (or confirm styling approach) inside `web/` or repo root.
- Wire existing files: `web/src/app/*`, `web/src/components/*`, `web/src/config/*`, `web/src/lib/*`, `web/src/styles/*`.
- Ensure global layout uses `AppShell` and bottom taskbar appears on all main pages.
- Add scripts (`dev`, `build`, `lint`) and verify the app runs.
- Keep the existing route map and shared contracts.
**Do not:** change section scope, rename routes, or add bottom-nav items.

## T1 - Home Page Agent
**Goal:** Build the home dashboard (`/`).
- Use `web/src/app/page.tsx`.
- Show hero banner, CTA to events, all 8 section cards, latest notices preview, upcoming events preview.
- Optional logged-in quick status strip (registrations/certificates).
- Use `HOME_SECTION_ITEMS` from config for section cards.
- Mobile-first, white/light-grey card UI.

## T2 - Auth & Profile Agent
**Goal:** Implement `/profile` with auth.
- Login/signup (pick MVP method: email/password or Google via Supabase/Firebase).
- Profile view/edit for student fields (name, email, phone, rollNo, department, year, semester).
- Protect student-only routes (`/my-events`, `/certificates`, `/register/*`).
- Provide auth context/hook for other agents (`useCurrentUser()` pattern).
- Keep profile UI consistent with theme.

## T3 - Notice Board Agent
**Goal:** Implement `/notices`.
- List notices, pinned/important first.
- Filter by category (All/General/Event/Important/Result), search.
- Notice detail expand/modal or detail view.
- Use `Notice` type; load from mock data first, then API/DB.
- Admin create/edit/delete/pin can be stubbed behind admin role.

## T4 - Events Agent
**Goal:** Implement `/events` and `/events/[id]`.
- Events listing cards with type/date/venue/mode/status.
- Filters: type, open for registration, search.
- Event detail page with full info and Register CTA.
- Register CTA goes to `/register/[eventId]` only when open.
- Use `Event` type and `isRegistrationOpen()` helper.

## T5 - Registration Agent
**Goal:** Implement `/register/[eventId]`.
- Read: `docs/REGISTRATION_AGENT_HANDOFF.md`, `docs/REGISTRATION_PAGE_SPEC.md`, `docs/API_SPEC.md`.
- Login required (redirect to `/profile?next=/register/[eventId]` when not authenticated).
- Prefill form from profile (`GET /api/me`).
- Validate required fields; prevent duplicate registration per student+event (UI + server).
- Enforce deadline/capacity/registrationOpen (UI + server).
- Save registration record via `POST /api/registrations`; show confirmation state + links to `/my-events` and event.
- Use `Registration`, `Event`, `User` types.
- Coordinate with T2 (auth/profile), T4 (event data/open list), T6 (my-events consumer).

## T6 - Registered Events Agent
**Goal:** Implement `/my-events`.
- Show logged-in student's registrations joined with event data.
- Tabs/filters: Upcoming, Past, All.
- Display registration/attendance/certificate status.
- Actions: view event, cancel (if allowed), go to certificate.
- Use `Registration` + `Event` types.

## T7 - Certificates Agent
**Goal:** Implement `/certificates`.
- Show logged-in student's certificates.
- Statuses: Available, Processing, Not eligible.
- Download/view only when available.
- V1: admin uploads certificate URL/file mapped to student+event; V2 generation.
- Use `Certificate` type.

## T8 - Contacts Agent
**Goal:** Implement `/contacts`.
- Contact cards grouped by role (Faculty, Student Lead, Team, General).
- Tap-to-call/email, copy, social links.
- Use `Contact` type; can start with mock/seed data.
- Include general IEDC contact/socials.

## T9 - B.Tech Things Agent
**Goal:** Implement `/btech`.
- Resource cards by category (Academic Calendar, Syllabus, Exam, Study Material, Links).
- Filters by semester/department/category as needed.
- Open/download links.
- Use `BTechResource` type; can start with mock/seed data.

## T10 - Admin Agent (Phase 2)
**Goal:** Admin management.
- Admin-only routes under `/admin`.
- Manage notices, events, registrations, attendance, certificates, contacts, B.Tech resources.
- Enforce role-based access.

---

## Coordinator Notes (Main Agent)
- If a shared type changes, update `web/src/lib/types.ts` and `docs/DATA_CONTRACTS.md`.
- If a route changes, update `web/src/config/navigation.ts` and docs.
- If a UI pattern repeats, add it to `web/src/components/ui/`.
- Keep the bottom taskbar limited to the 3 required icons. This is a product requirement.
