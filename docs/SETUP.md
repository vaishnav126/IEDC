# Setup Notes (Foundation)

## Current state
This workspace contains a **Next.js-style source scaffold** under `web/src` plus shared planning/docs. It is not yet wired to a runnable framework install because Node/npm were not available in the environment when scaffolded.

## What already exists
- Shared docs: `docs/MASTER_PLAN.md`, `docs/AGENT_HANDOFF.md`, `docs/DATA_CONTRACTS.md`, `docs/DESIGN_SYSTEM.md`, `docs/TASK_PROMPTS.md`
- Shared config: `web/src/config/navigation.ts`, `site.ts`, `theme.ts`
- Shared types/utils/mock data: `web/src/lib/*`
- Layout shell: `web/src/components/layout/*` (includes required 3-icon bottom taskbar)
- Route placeholders for all sections under `web/src/app/*`

## Recommended setup (when Node/npm is available)
1. Initialize a Next.js App Router + TypeScript app.
   - Preferred: create app in `web/` (or move scaffold into the generated structure).
2. Install dependencies and ensure `next dev` runs.
3. Use Tailwind or plain CSS; `web/src/styles/tokens.css` already defines theme tokens.
4. Confirm routes:
   - `/`, `/notices`, `/events`, `/events/[id]`, `/register/[eventId]`, `/my-events`, `/certificates`, `/contacts`, `/profile`, `/btech`
5. Confirm `AppShell` renders on all pages and content has bottom padding for the fixed taskbar.

## Required product constraints
- Bottom taskbar icons only: **Contact, Registration, Profile**.
- Home page includes all 8 section entry points.
- Theme: white + blended light grey.

## Handoff
After setup, report:
- framework chosen
- how to run (`npm run dev`)
- any file path changes from this scaffold
- what remains for section agents
