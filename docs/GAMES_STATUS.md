# Games Feature Audit & Status (A–I)

**Initial audit date:** 2026-12-19  
**Scope:** Games feature in `web/` only. No real database layer exists; Games data is an in-memory repo (`web/src/lib/repos/games.ts`) with SQL schema in `docs/db/games.sql`.

## Toolchain / verification environment

- Node **v26.15.1** and npm **11.21.3** are available through the local fnm multishell:
  `C:\Users\vaish\AppData\Local\fnm_multishells\29516_1797605445183` (not on the default PATH).
- Initial direct test run (`node --test web/src/lib/games/rules.test.mjs web/src/lib/games/logic.test.mjs`) **failed**:
  both files failed with `ERR_MODULE_NOT_FOUND` for extensionless `../daily` imports when Node natively strips TypeScript types.
- Initial `npx tsc --noEmit` in `web/` **failed** on unrelated pre-existing syntax errors:
  `src/app/events/page.tsx(54,42)`, `src/app/events/page.tsx(54,44)`, `src/lib/utils.ts(78,39)`.
  Games-file verification therefore needs a Games-scoped compile/test path.

## Audit findings (before implementation)

| ID | Item | Status | Evidence | Gaps / issues found |
|---|---|---|---|---|
| A | Six complete games | **Partial** | `web/src/components/games/{WordGuessGame,MiniSudokuGame,NumberMergeGame,MemoryMatchGame,LogicGatesGame,TechQuizGame}.tsx`, `web/src/config/{word-guess,logic-gates,tech-quiz}.ts`, `web/src/lib/games/{rules,sudoku}.ts`, `web/src/lib/game-storage.ts` | All six games exist with local persistence, stats, help/results, and submission logic. However: `LogicGatesGame.tsx` and `TechQuizGame.tsx` use `useRef` without importing it (TypeScript compile error); all six components define `showLeaderboard`/render `LeaderboardModal` but never pass `onLeaderboard` to `GameShell`, so leaderboards are unreachable; Tech Quiz does not reset `submittedRef` on replay; Mini Sudoku nests a `setNotes` update inside a `setGrid` updater and allows replay after a daily win; Memory Match per-difficulty best metadata is dropped by `recordGameResult`; Number Merge local win threshold is inconsistent with 2048; broken `?` glyphs in UI text. Content checks: Word Guess list is 5-letter words; Mini Sudoku generates unique 6×6 puzzles; Logic Gates has 20 authored levels (all solvable by inspection); Tech Quiz has 46 questions with explanations and shuffled rounds. |
| B | Game Center (`/games`) | **Partial** | `web/src/app/games/page.tsx`, `web/src/config/navigation.ts` (`GAME_ITEMS`), `web/src/app/games/[slug]/page.tsx`, `web/src/config/games.ts` | Cards show availability, daily badge, streak, disabled messaging, suggest-a-game link, server config fetch, and post-login sync trigger. Duplicate game lists exist (`GAMES` in `config/games.ts` and `GAME_ITEMS` in `config/navigation.ts`) with matching six V1 entries. Broken glyphs: `??` placeholder for coming-soon/streak and `6?6` in navigation description. |
| C | Backend score / leaderboard / stats / sync / admin APIs | **Partial** | `web/src/app/api/games/{config,stats,sync}/route.ts`, `web/src/app/api/games/[id]/{score,leaderboard}/route.ts`, `web/src/app/api/admin/games/**`, `web/src/lib/repos/games.ts`, `web/src/lib/games/rules.ts`, `web/src/lib/rate-limit.ts` | All required route handlers exist, including admin routes that were initially suspected missing. Score validation, plausibility bounds, rate limiting, daily-once IST rule, sync merge, stats, and admin delete/reset exist. Gaps: in-memory only (no DB layer); leaderboard cache stores caller-personalized `isMe` entries under a cache key without `userId` (can leak another user's "me" flag / hidden label); public entries still include `userId: "hidden"` and `createdAt`; hidden users see `"You (hidden)"` instead of `"Anonymous"`; memory-match "best score" comparison passes `moves: undefined`; admin scores route reaches into private repo internals via `(gamesRepo as any).scores` instead of a repo method. |
| D | Leaderboard UI | **Partial** | `web/src/components/games/LeaderboardModal.tsx`, `web/src/components/games/GameShell.tsx` | Modal supports daily/weekly/all-time tabs, top entries, `me` rank, sign-in hint, and privacy note. It is **unreachable** from all games because `onLeaderboard` is never passed to `GameShell`. Broken glyphs: `Loading leaderboard?` and `Settings ? Games`. |
| E | `/admin/games` | **Partial** | `web/src/app/admin/games/page.tsx`, admin routes under `web/src/app/api/admin/games/**`, `web/src/app/admin/page.tsx` | UI supports enable/disable, leaderboard view, recent score list, delete score with confirm, and reset leaderboard requiring typing `RESET`. Routes exist with role checks. Gaps: broken glyphs (`?` for separators, loading, user suffix, back arrow); recent scores route uses `as any` private access; relies on mock auth scaffold. |
| F | Privacy: first name + last initial, semester, Settings toggle | **Partial** | `web/src/lib/games/rules.ts` (`displayNameForUser`), `web/src/lib/repos/games.ts`, `web/src/app/settings/page.tsx`, `web/src/app/api/me/route.ts`, `web/src/lib/types.ts` | Settings already has the single "Games" → "Show me on leaderboards" toggle; `/api/me` accepts `showOnLeaderboard`; display names use first name + last initial; email/phone/photo never shown; leaderboard hides semester when off. Gaps: hidden entries can show `"You (hidden)"`; cache personalization issue in C; settings toggle has broken `?Anonymous?` and `Loading preference?` glyphs; `/api/me` PATCH comment does not list `showOnLeaderboard`. |
| G | Automated tests + `npm test` script | **Partial** | `web/src/lib/games/rules.test.mjs`, `web/src/lib/games/logic.test.mjs`, `web/package.json` | Two Node test files exist but `package.json` has no `test` script and direct Node execution fails due to TypeScript extensionless module resolution. Missing coverage for repo behavior (daily once, leaderboard ordering/privacy/cache, sync merge, admin delete/reset), content invariants (46 quiz questions/options/explanations, 20 logic levels solvable, word list format), and daily IST helpers. |
| H | Load-test script | **Not done** | `scripts/` directory is empty | No load-test script for score/leaderboard/stats/sync endpoints exists. Need an additive Node script with configurable base URL/concurrency/requests and summary output. |
| I | Docs updates | **Partial** | `docs/API_SPEC.md`, `docs/LAUNCH_CHECKLIST.md`, `docs/SITE_GUIDE.md`, `docs/db/games.sql`, `docs/GAMES_STATUS.md` | Games sections already document endpoints, privacy, V1 game IDs, schema, and admin routes. Missing: this status doc, updated test/load-test commands and status, accurate privacy/response notes after fixes, and games-related broken-glyph cleanup. `docs/db/games.sql` already contains config/scores/stats tables, constraints, indexes, unique daily index, and `users.show_on_leaderboard`. |

## Planned work (additive, Games-scoped)

1. Fix Games compilation/gameplay issues and wire the Leaderboard button in all six games.
2. Fix leaderboard cache personalization/privacy response and add a repo-level `listScores` method for admin moderation.
3. Add a Games test runner + tests and `npm test` script.
4. Add a load-test script for Games endpoints.
5. Update Games docs (including replacing broken glyphs in Games UI/docs touched by this feature) and record final verification results.

## Final verification results (2026-12-19)

- **Games-scoped TypeScript check:** passed with `0` errors across all Games pages, components, API routes, repo, client, config, `settings/page.tsx`, and `api/me/route.ts`.
  - Fixed `web/src/app/games/[slug]/page.tsx` (`game.key` -> `game.slug`) so admin-disabled games actually show unavailable state.
  - Fixed `web/src/components/games/MemoryMatchGame.tsx` (`config.cols`/`config.rows` -> `diff.cols`/`diff.rows`) preventing a ReferenceError on win.
- **Game component hardening (no rule/visual changes):**
  - Rendered missing `<LeaderboardModal />` in `TechQuizGame.tsx`, restored `selected` on refresh to prevent double-answering, and cleared finish timeout on restart/unmount.
  - Added `hydratedRef` persistence guards across all six games so initial mount cannot overwrite saved localStorage state before load completes.
  - Fixed `setInterval` recreation on every tick in `MiniSudokuGame.tsx` and `MemoryMatchGame.tsx` using refs, cleared flip/result timers on restart/unmount, and reset `submittedRef` (and Sudoku history) on IST day rollover.
  - Extracted pure Number Merge rules to `web/src/lib/games/number-merge.ts` for unit testing and guarded keyboard handler against inputs.
  - Replaced `aria-pressed` with `aria-selected` on `role="gridcell"` in `MiniSudokuGame.tsx`.
  - Updated `web/src/app/games/page.tsx` to show overall best active streak and per-game streak, and refresh displayed streaks from server after post-login sync.
  - Updated `web/src/lib/games-client.ts` to only queue retryable failures (network, 429, 5xx) instead of permanent 400/401/403/404 errors, and support `offset` pagination.
- **Backend / scale / privacy:**
  - `web/src/lib/repos/games.ts`: keyed leaderboard cache by `gameId|period|IST-day` (shared across `limit`/`offset` pages), added `total`/`offset`/`hasMore` pagination, and sanitized `syncMyStats` bounds & future dates.
  - `web/src/app/api/games/*` & `web/src/app/api/admin/games/*`: Next 14/15 `params` union compatibility, `X-RateLimit-*` headers on score/sync, `offset` query support on leaderboard, and known-`gameId` check on `PATCH /api/admin/games`.
  - `web/src/app/api/me/route.ts`: calls `rememberGamesUser(auth.user)` after `PATCH` so toggling `showOnLeaderboard` updates leaderboard display immediately.
  - `web/src/lib/rate-limit.ts`: lazy pruning when bucket map exceeds 500 entries.
- **Automated tests (`npm test` in `web/`):** `39/39` passed (`336ms`), including new tests for Number Merge rules, leaderboard pagination/tie-breaking, and sync sanitization.
- **ESLint (Games files):** `0` errors (`4` pre-existing React hook dependency warnings in `admin/games/page.tsx`, `LogicGatesGame.tsx`, `MemoryMatchGame.tsx`).
- **Load test (`scripts/load-test-games.mjs`):** `200` distinct simulated users (`concurrency=25`, `600` total requests) against a local Node server backed by `InMemoryGamesRepo` + `rateLimit` completed in `0.49s` (`1235.6 req/s`, `0` errors):
  - `submit`: `p50=17.0ms`, `p95=66.1ms`, `p99=75.2ms` (`201: 200`)
  - `leaderboard`: `p50=14.4ms`, `p95=33.3ms`, `p99=39.8ms` (`200: 200`)
  - `stats`: `p50=14.2ms`, `p95=23.2ms`, `p99=28.1ms` (`200: 200`)
- **Pre-existing unrelated blockers (not modified):**
  - `web/package.json` has a leading UTF-8 BOM causing `npm run build` (`JSON.parse` in webpack) to fail.
  - `web/src/app/events/page.tsx` and `web/src/lib/utils.ts` have pre-existing TypeScript syntax errors blocking repo-wide `npx tsc --noEmit`.
  - Auth remains the dev mock scaffold (`web/src/lib/auth.ts`), and Games data remains in-memory (`web/src/lib/repos/games.ts`) until connected to Postgres using `docs/db/games.sql`.
