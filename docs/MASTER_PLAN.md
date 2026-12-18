# IEDC Connect - Master Plan

## Goal
Create a college IEDC web app that activates students for upcoming IEDC events and makes participation simple.

## Users
- **Students:** view notices/events, register, track registered events, download certificates, view contacts/profile/B.Tech info.
- **IEDC Admins (phase 2):** manage notices/events/registrations/attendance/certificates/contacts/resources.

## Navigation / Routes
| Route | Page | Access |
|---|---|---|
| `/` | Home (hub) | Public |
| `/notices` | Notice Board | Public |
| `/events` | Events listing | Public |
| `/events/[id]` | Event details | Public |
| `/register/[eventId]` | Event registration form | Student login |
| `/my-events` | Registered events | Student login |
| `/certificates` | Certificates | Student login |
| `/contacts` | Contacts | Public |
| `/profile` | Profile / Login | Public entry |
| `/btech` | B.Tech things | Public |
| `/admin/*` | Admin (phase 2) | Admin |

## Bottom Taskbar (required)
Only 3 icons:
- Contact (`/contacts`)
- Registration (`/events?open=registration`) - center/primary
- Profile (`/profile`)

No other icons in bottom taskbar.

## Home Page (required)
Home must show all section entry points:
- Notice Board (announcements from IEDC)
- Events (upcoming workshops, hackathons, etc.)
- Registration (sign up for events)
- Registered Events (student's joined events)
- Certificates (for attended events)
- Contacts (who to reach in the cell)
- Profile (student account/details)
- B.Tech Things (college-related academic info)

Recommended home layout:
1. Top bar (logo + greeting/login + notifications)
2. Hero banner ("Innovate. Build. Participate." / upcoming events CTA)
3. Quick status strip (logged-in only)
4. All-sections card grid
5. Latest notices preview
6. Upcoming events preview
7. Bottom taskbar

## Section Briefs

### Notice Board
- Announcements list, pinned/important first.
- Fields: title, body, category, date, postedBy, pinned, attachment.
- Admin CRUD later.

### Events
- Cards/list with filters (type/date/open).
- Detail page with full info and Register CTA.
- Fields: title, type, date/time, venue, mode, poster, deadline, capacity, registrationOpen.

### Registration
- Prefilled form from profile.
- Prevent duplicates; enforce deadline/capacity.
- Login required.

### Registered Events
- Student's own list (Upcoming/Past/All).
- Shows registration/attendance/certificate status.

### Certificates
- List/download available certificates.
- Visible only when attendance confirmed and certificate issued.
- V1: admin uploads certificate file; V2: auto-generate.

### Contacts
- IEDC team contact cards grouped by role.
- Tap-to-call/email, social links.

### Profile
- Login/signup/profile details/edit/logout.
- Student fields: name, email, phone, rollNo, department, year, semester.

### B.Tech Things
- Academic resources/info by category/semester/department.
- Links/files, calendar, syllabus, exam schedules etc. (confirm scope with team).

## Data Entities (high level)
- User/Student
- Notice
- Event
- Registration
- Attendance (can be part of Registration in v1)
- Certificate
- Contact
- BTechResource

## MVP Recommendation
- Frontend: Next.js + React + Tailwind (or equivalent)
- Backend: Supabase (Auth + Postgres + Storage) for fast MVP
- V1 real data: Events, Notices, Registration, Profile
- V1 static/seeded: Contacts, B.Tech resources (can move to DB later)

## Build Order
T0 Foundation -> T1 Home -> T2 Auth/Profile -> T4 Events -> T5 Registration -> T3 Notices -> T6 Registered Events -> T8 Contacts -> T9 B.Tech -> T7 Certificates -> T10 Admin.
