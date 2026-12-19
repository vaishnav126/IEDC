# Docs index (IEDC TEC CONNECT)

This folder contains project documentation for the `web/` app and the surrounding repo.

## Start here

- [`SITE_GUIDE.md`](./SITE_GUIDE.md) ? complete map of the project (verified against code): structure, routes, APIs, data models, config, auth, storage, env vars, and how-to recipes.
- [`LAUNCH_CHECKLIST.md`](./LAUNCH_CHECKLIST.md) ? honest launch-readiness audit for 100+ students with evidence, blockers, priorities, and a frontend/backend work split.

## Existing docs (context / specs)

- [`MASTER_PLAN.md`](./MASTER_PLAN.md) ? original product plan (some navigation notes are outdated; see SITE_GUIDE mismatches).
- [`DATA_CONTRACTS.md`](./DATA_CONTRACTS.md) ? shared entity contract notes (TypeScript in `web/src/lib/types.ts` is the source of truth).
- [`API_SPEC.md`](./API_SPEC.md) ? endpoint contracts (partially implemented as in-memory stubs; see SITE_GUIDE/LAUNCH_CHECKLIST for actual status).
- [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) ? original design direction (older palette; actual implemented theme is Ember Glow in `web/src/styles/tokens.css` and `web/src/config/theme.ts`).
- [`BRAND.md`](./BRAND.md) ? Ember Glow brand reference.
- [`SETUP.md`](./SETUP.md) ? local setup notes.
- [`HOME_PAGE_SPEC.md`](./HOME_PAGE_SPEC.md), [`REGISTRATION_PAGE_SPEC.md`](./REGISTRATION_PAGE_SPEC.md), [`CONTACTS_PAGE_SPEC.md`](./CONTACTS_PAGE_SPEC.md) ? section specs.
- [`TASK_PROMPTS.md`](./TASK_PROMPTS.md), [`AGENT_HANDOFF.md`](./AGENT_HANDOFF.md), [`AGENT_MESSAGES.md`](./AGENT_MESSAGES.md), [`REGISTRATION_AGENT_HANDOFF.md`](./REGISTRATION_AGENT_HANDOFF.md) ? agent coordination notes.

## How to keep docs updated

- When adding/changing a route, API, env var, localStorage key, or data model, update `SITE_GUIDE.md` in the same change.
- When a blocker is fixed, move it in `LAUNCH_CHECKLIST.md` (keep evidence: file/endpoint/command result).
- Treat code as source of truth. If a spec doc conflicts with code, either update the spec or record the mismatch in `SITE_GUIDE.md`.
- Re-run `npm run build`, `npm run lint`, `npm run typecheck`, and tests before launch and record results in `LAUNCH_CHECKLIST.md`.
