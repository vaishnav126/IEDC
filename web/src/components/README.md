# Components

Shared React components for the IEDC TEC CONNECT frontend. Prefer reusing these and the CSS classes in `src/styles/globals.css` instead of duplicating markup per page.

## Providers (`/`)

- `Providers.tsx` - `ClientProviders`: wraps `PreferencesProvider`, `ToastProvider`, and `ServiceWorkerRegister` (used by `app/layout.tsx`).

## Layout (`layout/`)

- `AppShell.tsx` - global page frame: `TopBar` + `<main>` + `BottomTaskbar`.
- `TopBar.tsx` - brand/logo, greeting/account state, hamburger menu from `config/navigation.ts` (`MENU_ITEMS`); probes `/api/me` with `skipAuthRedirect`.
- `BottomTaskbar.tsx` - fixed bottom navigation from `BOTTOM_NAV_ITEMS` (Home, Profile, B.Tech, Contact).

## UI primitives (`ui/`)

- `Button.tsx` - shared button styles/variants.
- `Card.tsx` - card container.
- `Badge.tsx` - small label badge.
- `StatusBadge.tsx` - semantic status pill (registration/attendance/idea/certificate states).
- `Logo.tsx` - renders `/logo.svg` and falls back to the text placeholder on image error.
- `ToastProvider.tsx` - toast context/viewport (`useToast`); also consumes the `iedc_flash_toast` sessionStorage flash toast after 401 redirects.
- Legacy unused (kept): `SectionCard.tsx`, `EventCardHeader.tsx`.

## Theme (`theme/`)

- `PreferencesProvider.tsx` - `usePreferences`: theme (light/dark/system), text size, bold text, high contrast, colour-blind palette, reduce motion; persisted in `iedc_prefs_v1` and applied to `<html>` data attributes.

## PWA (`pwa/`)

- `ServiceWorkerRegister.tsx` - registers `/sw.js` in production only.

## Home (`home/`)

- `ImportantNoticeBanner.tsx` - active Home banner from `/api/important-notice`.
- `HeroBanner.tsx` - Home hero section.
- `QuickStatusStrip.tsx` - signed-in summary counts.
- `HomeSectionGrid.tsx` - section navigation grid from `config/navigation.ts`.
- `NoticePreviewList.tsx` - latest notices preview.
- `EventPreviewList.tsx` - upcoming events preview.
- `QuoteSection.tsx` - daily quote / admin quote override.

## Events and registration (`events/`, `registration/`)

- `events/EventRegisterButton.tsx` - register/cancel button with optimistic UI and pending-payment state.
- Legacy unused (kept): `registration/EventSummaryCard.tsx`, `registration/RegistrationForm.tsx` (the `/register/[eventId]` route now redirects to the event detail page).

## Contacts (`contacts/`)

- `ContactGroupSection.tsx` - grouped contact list section.
- `ContactCard.tsx` - faculty/team/lead contact card.
- `GeneralContactCard.tsx` - general IEDC contact card.
- `ContactActions.tsx` - call, email, copy, and social link actions.

## Games (`games/`)

- `GameShell.tsx` - shared game layout/result/stats building blocks.
- `LeaderboardModal.tsx` - per-game leaderboard modal (daily/weekly/all-time, personal rank, privacy note).
- `WordGuessGame.tsx`, `MiniSudokuGame.tsx`, `NumberMergeGame.tsx`, `MemoryMatchGame.tsx`, `LogicGatesGame.tsx`, `TechQuizGame.tsx` - the six playable games.

Add new shared UI here instead of duplicating per page, and keep components mobile-first, accessible (labels, keyboard, live regions), and respectful of text-size / reduce-motion / high-contrast preferences.
