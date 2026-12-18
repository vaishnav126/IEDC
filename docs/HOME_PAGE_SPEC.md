# Home Page Spec (T1) — Detailed Build Guide

This is the implementation guide for the Home page agent.

## 1. Purpose
The Home page is the IEDC hub. It should help a student quickly:
- see what's new (notices)
- see what's happening (events)
- register for events
- reach the 3 main actions (Contacts, Registration, Profile) via bottom taskbar
- access every section of the app

## 2. Route / File Ownership
- Route: `/`
- Primary file: `web/src/app/page.tsx`
- Can create child components under: `web/src/components/home/*` (recommended)
- Reuse: `AppShell` (already in `web/src/app/layout.tsx`), shared types/config/mock data

## 3. Required Sections (top to bottom)

### A. Top bar (already provided by AppShell)
- Logo + app name (`IEDC Connect`) links to `/`
- Greeting (`Hi, <name>`) or `Login` link to `/profile`
- Notification icon (visual placeholder is fine for v1)

### B. Hero / Welcome banner
- Light grey blended card (`--bg-soft` / `#F7F8FA`)
- Small label: `IEDC CONNECT`
- Main heading: `Innovate. Build. Participate.` (or similar from `siteConfig.tagline`)
- Short description (1-2 lines)
- Primary CTA button: `Explore Upcoming Events` -> `/events`
- Optional subtle illustration placeholder (no heavy graphics)

### C. Quick status strip (logged-in only)
Show only when a user session exists. If no auth yet, hide this block safely.
- Example chips/cards:
  - `X upcoming registrations` -> `/my-events`
  - `X certificates available` -> `/certificates`
- Data source (future): `GET /api/me/summary`
- Fallback: hide or show static placeholders behind a feature flag (prefer hide)

### D. All Sections grid (REQUIRED)
Must display entry points for **all** sections:
1. Notice Board -> `/notices`
2. Events -> `/events`
3. Registration -> `/events?open=registration`
4. Registered Events -> `/my-events`
5. Certificates -> `/certificates`
6. Contacts -> `/contacts`
7. Profile -> `/profile`
8. B.Tech Things -> `/btech`

**Implementation rule:** render from `HOME_SECTION_ITEMS` in `web/src/config/navigation.ts`.
Do not hardcode the list separately (prevents drift).

**Card UI (each):**
- icon (simple line icon/emoji placeholder ok for v1)
- title
- short description
- whole card clickable
- white card, light border, soft hover

**Responsive layout:**
- Mobile: 2 columns (or 1 column if very narrow)
- Tablet/Desktop: 3-4 columns

### E. Latest Notices preview
- Section header: `Latest Notices` + `View all` link -> `/notices`
- Show top 2-3 notices (pinned/important first, newest next)
- Each item shows: category badge, title, date (short), optional "Pinned"
- Click item -> `/notices` (or `/notices#<id>` / detail route if implemented later)
- Data source: `GET /api/notices?limit=3&pinnedFirst=true` or `mockNotices`

### F. Upcoming Events preview
- Section header: `Upcoming Events` + `View all` link -> `/events`
- Show top 2-3 upcoming/open events
- Each card shows: title, type badge, date/time, venue/mode, registration status (Open/Closed)
- CTA/link: `View` -> `/events/[id]` and/or `Register` -> `/register/[eventId]` when open
- Data source: `GET /api/events?upcoming=true&limit=3&openFirst=true` or `mockEvents`

### G. Bottom taskbar (already provided by AppShell)
Must remain exactly: **Contact, Registration, Profile**. No extra icons.

## 4. UI / Theme Rules
- White + blended light grey only (see `docs/DESIGN_SYSTEM.md`)
- Cards: white background, `#E3E6EA` border, radius 12-16px
- Use muted text `#6B7280` for descriptions/meta
- Primary button/accent: `#4B5563` (or project accent token)
- Keep spacing generous; avoid clutter
- Add page bottom padding so content is not hidden behind fixed taskbar (AppShell/global style should handle)

## 5. Data & Backend Integration

### Frontend data needs
| UI block | Data | Source (preferred) | Fallback |
|---|---|---|---|
| All sections grid | nav items | `HOME_SECTION_ITEMS` (local config) | none |
| Latest notices preview | notices[] | `GET /api/notices?limit=3&pinnedFirst=true` | `mockNotices` |
| Upcoming events preview | events[] | `GET /api/events?upcoming=true&limit=3&openFirst=true` | `mockEvents` |
| Quick status strip | counts/summary | `GET /api/me/summary` (auth) | hide block |

### Suggested frontend pattern
- Create a small data function layer (e.g. `web/src/lib/home-data.ts`) so the page doesn't hardcode fetch logic.
- Handle `loading`, `empty`, `error` states for notices/events previews.
- If using Next.js server components, fetch server-side where possible; otherwise use client fetch with skeletons.

### Backend/API contracts (for API agent)
See `docs/API_SPEC.md`. Minimum for Home page:
- `GET /api/notices?limit=3&pinnedFirst=true`
- `GET /api/events?upcoming=true&limit=3&openFirst=true`

Response shape (simple):
```json
{ "data": [/* Notice[] or Event[] */] }
```

## 6. Component Breakdown (recommended)
Create these to keep code clean:
- `web/src/components/home/HeroBanner.tsx`
- `web/src/components/home/QuickStatusStrip.tsx`
- `web/src/components/home/HomeSectionGrid.tsx`
- `web/src/components/home/NoticePreviewList.tsx`
- `web/src/components/home/EventPreviewList.tsx`

Optional shared UI:
- `web/src/components/ui/EmptyState.tsx`
- `web/src/components/ui/SectionHeader.tsx`

## 7. States & Edge Cases
- **Notices empty:** "No announcements yet. Check back soon." + link to notices page
- **Events empty:** "No upcoming events right now." + link to events page
- **API error:** small inline error card with "Try again" (do not break whole page)
- **No logged-in user:** hide quick status strip; Profile taskbar item still works
- **Long titles/text:** clamp/ellipsis to keep cards tidy

## 8. Accessibility / UX
- Semantic headings (`h1` for hero, `h2` for sections)
- Buttons/links keyboard focus visible
- Touch targets >= 44px (cards/buttons/taskbar)
- Contrast readable on white/light grey
- Status not color-only (use text labels like Open/Closed)

## 9. Acceptance Criteria (done when)
- Home page renders at `/` inside `AppShell`
- All 8 section cards are visible and link to correct routes
- Section cards come from `HOME_SECTION_ITEMS` config
- Latest notices preview shows real/mock data with "View all"
- Upcoming events preview shows real/mock data with "View all"
- Bottom taskbar still shows only Contact, Registration, Profile
- Layout looks good on mobile (360px) and desktop
- No console errors; empty/error states handled

## 10. Handoff Notes Template (return to main agent)
- Files changed:
- Components added:
- Data source used (mock/API):
- API endpoints required/consumed:
- Shared config/type changes (if any):
- TODOs/blockers:
