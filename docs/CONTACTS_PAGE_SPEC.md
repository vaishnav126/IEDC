# Contacts Page Spec (T8) — Detailed Build Guide

This is the implementation guide for the Contacts page agent.

## 1. Purpose
The Contacts page helps students quickly find the right IEDC person to contact for events, registrations, certificates, or general queries.

## 2. Route / File Ownership
- Route: `/contacts`
- Primary file: `web/src/app/contacts/page.tsx`
- Can create child components under: `web/src/components/contacts/*` (recommended)
- Reuse: `AppShell`, `Contact` type, mock data, theme tokens

## 3. Required Page Structure

### A. Page header
- Title: `Contacts`
- Subtitle: `Who to reach in the IEDC cell` (or similar)
- Optional small helper text: "For event or registration queries, contact the student lead or IEDC email."

### B. General IEDC contact block (top)
A highlighted card for general contact (from `group: "general"` or site config):
- IEDC/cell name
- Official email
- Phone (if available)
- Social links (Instagram/LinkedIn/website)
- Optional location/office hours (if provided later)

### C. Grouped contact sections
Display contacts grouped and ordered:
1. **Faculty Coordinator(s)** (`group: "faculty"`)
2. **Student Lead(s)** (`group: "student_lead"`)
3. **Team / Core Members** (`group: "team"`)
4. **General / Other** (`group: "general"`, if not shown in top block)

Each group:
- Section title
- Responsive grid/list of contact cards
- Hide empty groups

### D. Contact card content
For each contact show (when available):
- Avatar/photo or initials fallback
- Name
- Role
- Department (optional)
- Phone
- Email
- Social links (optional)

### E. Actions (required)
- **Call:** `tel:` link (mobile-friendly)
- **Email:** `mailto:` link
- **Copy:** copy phone/email to clipboard with small "Copied" feedback
- **Open social link:** external link (`target="_blank"` + safe rel)

### F. States
- Loading skeleton/cards
- Empty state: "Contact details will be updated soon."
- Error state: "Couldn't load contacts. Please try again."

## 4. UI / Theme Rules
- White + blended light grey theme (match home page)
- Card layout with light border (`#E3E6EA`) and soft radius
- Group headings clear but not heavy
- Action buttons/icons simple and readable
- Mobile-first: cards stack on small screens; tap targets >= 44px
- Keep bottom padding safe for fixed taskbar (handled by shell)

## 5. Data & Backend Integration

### Data type
Use `Contact` from `web/src/lib/types.ts`:
```ts
{
  id, name, role, group, department?, phone?, email?, photoUrl?, socials?, order?
}
```

### Frontend data source
- Preferred: `GET /api/contacts`
- Fallback for local/dev: `mockContacts` from `web/src/lib/mock-data.ts`

### API contract (backend)
`GET /api/contacts` (public)
```json
{
  "data": [
    {
      "id": "contact_001",
      "name": "Faculty Coordinator Name",
      "role": "Faculty Coordinator",
      "group": "faculty",
      "department": "IEDC",
      "phone": "9000000010",
      "email": "iedc.faculty@college.edu",
      "order": 1
    }
  ]
}
```

Optional query params (v2): `?group=faculty`

### Backend implementation notes
- Stub route exists at `web/src/app/api/contacts/route.ts` (returns mock data). 
- Replace mock data with DB query later (Supabase/Firebase/Postgres).
- Sort by `group` order (faculty, student_lead, team, general) then `order` ascending.
- Do not require auth for GET (public page).

### Admin (phase 2, not required for T8)
- `POST /api/admin/contacts`
- `PUT /api/admin/contacts/:id`
- `DELETE /api/admin/contacts/:id`
- Admin role required

## 6. Suggested Component Breakdown
- `web/src/components/contacts/ContactGroupSection.tsx`
- `web/src/components/contacts/ContactCard.tsx`
- `web/src/components/contacts/ContactActions.tsx`
- `web/src/components/contacts/GeneralContactCard.tsx`

## 7. Interaction Details
- Phone click opens dialer on mobile (`tel:+91...` format when normalized)
- Email click opens mail client
- Copy action uses Clipboard API with fallback message if unavailable
- External socials open in new tab
- If a field is missing, hide that action (don't show broken links)

## 8. Accessibility / UX
- Semantic headings (`h1`, `h2` for groups)
- Buttons have labels/aria-labels (e.g., "Call Faculty Coordinator")
- Visible focus states
- Sufficient color contrast
- Do not rely on icon-only actions without labels/tooltips/text

## 9. Acceptance Criteria (done when)
- `/contacts` page renders inside `AppShell`
- Contacts are grouped by role/group and sorted
- Call/email/copy/social actions work
- Mobile layout is clean and usable
- Uses `Contact` type and mock/API data source (no hardcoded JSX-only data)
- Loading/empty/error states exist
- Bottom taskbar remains only Contact, Registration, Profile

## 10. Handoff Notes Template (return to main agent)
- Files changed:
- Components added:
- Data source used (mock/API):
- API routes implemented/consumed:
- Shared type/config changes (if any):
- TODOs/blockers:
