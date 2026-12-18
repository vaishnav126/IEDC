# IEDC Connect (College Web App)

Web app for the college IEDC cell to keep students active and informed about upcoming IEDC activities.

## Purpose
- Publish IEDC announcements
- Showcase upcoming workshops, hackathons, and events
- Let students register and track their participation
- Provide certificates and college-related B.Tech resources

## Home Page Sections (all visible on home)
- Notice Board
- Contacts
- Events
- Registration
- Registered Events
- Certificates
- Profile
- B.Tech Things

## Bottom Taskbar (fixed, main icons only)
The bottom taskbar must contain **only** these 3 icons:
1. **Contact** -> `/contacts`
2. **Registration** -> `/events?open=registration` (registration hub / open events)
3. **Profile** -> `/profile`

Home is accessed via the IEDC logo/name in the top bar. Do not add extra icons to the bottom taskbar.

## Design Theme
- Primary background: white (`#FFFFFF`)
- Blended light grey surfaces: `#F7F8FA`, `#F1F3F5`
- Borders/dividers: `#E3E6EA`
- Text: `#1F2937` (primary), `#6B7280` (secondary)
- Accent: muted dark grey/brand accent (use sparingly for active/CTA)
- Style: clean, minimal, card-based, mobile-first, subtle borders, no heavy shadows

## Workspace Structure
```text
IEDC/
  README.md
  docs/
    MASTER_PLAN.md          # Product scope and build plan
    AGENT_HANDOFF.md        # Rules for section agents (READ FIRST)
    AGENT_MESSAGES.md           # Main-agent instructions/messages to section agents
    REGISTRATION_AGENT_HANDOFF.md # Quick start for Registration agent (T5)
    HOME_PAGE_SPEC.md           # Detailed Home page build spec (T1)
    CONTACTS_PAGE_SPEC.md       # Detailed Contacts page build spec (T8)
    REGISTRATION_PAGE_SPEC.md   # Detailed Registration page build spec (T5)
    API_SPEC.md             # Backend/API contracts for sections
    TASK_PROMPTS.md         # Ready-to-assign section task prompts
    DATA_CONTRACTS.md       # Shared data models/entities
    DESIGN_SYSTEM.md        # Theme tokens and UI rules
    SETUP.md                # Foundation setup notes
  web/                      # App source scaffold (to be wired into a runnable framework)
    src/
      app/                  # Route/page placeholders + API route stubs
      components/
        layout/             # AppShell, TopBar, BottomTaskbar
        ui/                 # Shared UI components
      config/               # Navigation, site config, theme tokens
      lib/                  # Types, mock data, utilities
      styles/               # Global styles/tokens
    public/
```

## Agent Workflow (Important)
This repo is intended to be built by multiple section agents.

1. **Read `docs/AGENT_HANDOFF.md` before making changes.**
2. Use shared contracts in `web/src/lib/types.ts` and `web/src/config/navigation.ts`.
3. Do not rename routes or bottom-taskbar items without updating the shared config/docs.
4. Keep the white + light-grey theme consistent.
5. Each agent should work only in its assigned section files and shared components when needed.

## Suggested Build Order
1. T0 Foundation (layout shell, theme, routing, shared types)
2. T1 Home page
3. T2 Auth & Profile
4. T4 Events
5. T5 Registration
6. T3 Notice board
7. T6 Registered events
8. T8 Contacts
9. T9 B.Tech things
10. T7 Certificates
11. T10 Admin (phase 2)

## Status
Foundation/scaffold artifacts created for multi-agent implementation. A runnable framework setup (Next.js/Vite + package install) should be completed by the foundation agent when Node/npm is available in the environment.
