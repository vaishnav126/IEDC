# Design System

## Theme Direction
Clean, minimal, college-friendly. White base with blended light grey. No heavy shadows or loud colors.

## Color Tokens
| Token | Hex | Use |
|---|---|---|
| `--bg` | `#FFFFFF` | Main page background |
| `--bg-soft` | `#F7F8FA` | Page sections / canvas |
| `--surface` | `#FFFFFF` | Cards, panels |
| `--surface-muted` | `#F1F3F5` | Inputs, icon wells, hover |
| `--border` | `#E3E6EA` | Borders, dividers |
| `--text` | `#1F2937` | Primary text |
| `--text-muted` | `#6B7280` | Secondary text |
| `--accent` | `#4B5563` | Primary action / active icon |
| `--accent-soft` | `#ECEFF2` | Accent background |
| `--success` | `#2E7D6B` | Success badge/text |
| `--warning` | `#B38A2E` | Warning badge/text |
| `--danger` | `#D96C6C` | Error badge/text |

## Typography
- Font: Inter / Poppins / system sans-serif.
- Page title: 24-30px, semibold.
- Section title: 18-20px, semibold.
- Body: 14-16px, regular.
- Caption/meta: 12-13px, muted.

## Layout
- Mobile-first; max content width ~1100px on desktop.
- Page padding: 16px mobile, 24px desktop.
- Bottom taskbar height: ~72px + safe-area inset; add bottom padding to pages (`pb-24` equivalent).
- Card radius: 12-16px. Button/input radius: 10-12px.

## Components
- **Top bar:** logo/name left, greeting/notification/profile action right.
- **Bottom taskbar (ONLY 3 icons):** Contact, Registration (center/emphasized), Profile.
- **Section card:** icon in muted well, title, subtitle, chevron.
- **Event card:** poster, type badge, title, date/time, venue, CTA.
- **Notice card:** category badge, date, title, preview, pinned indicator.
- **Status badges:** soft tinted background + muted text (not neon).
- **Empty state:** icon + short message + action.

## Interaction
- Hover/focus: light grey background or border darken slightly.
- Active nav icon: accent color + label.
- Primary button: accent background, white text.
- Secondary button: white background, grey border.

## Accessibility
- Visible focus states.
- Minimum touch target 44x44px.
- Text contrast must remain readable on white/light-grey.
- Do not use color alone for status; include labels.
