# IEDC TEC CONNECT - Brand Guide ("Ember Glow")

This is the reference for app UI and student-made promo material (posters, Instagram posts, stickers, merch). The app's source of truth for colours is `web/src/styles/tokens.css` (synced in `web/src/config/theme.ts`). Change the accent once there (`--accent` / `--ember-500`) to rebrand the app.

## Palette

### Light
| Token | Hex |
|---|---|
| Background | `#FFFFFF` |
| Background (soft) | `#FAF7F5` |
| Surface | `#FFFFFF` |
| Surface (muted) | `#F3EEEA` |
| Border | `#E7DED8` |
| Border (strong) | `#D4C8C0` |
| Text | `#1F1A17` |
| Muted text | `#6B605A` |
| Accent (ember) | `#C23F0C` *(adjusted slightly from `#D9480F` for WCAG AA >= 4.5:1 on light surfaces & white button text)* |
| Accent hover | `#A93609` *(adjusted from `#BF3F0C` to keep a clear hover step)* |
| Accent soft | `#FFF0E8` |
| On-accent text | `#FFFFFF` (5.24:1 on `#C23F0C`) |

### Dark
| Token | Hex |
|---|---|
| Background | `#141110` |
| Background (soft) | `#1B1715` |
| Surface | `#221D1A` |
| Surface (muted) | `#2B2521` |
| Border | `#3A322D` |
| Border (strong) | `#4A403A` |
| Text | `#F5EEE9` |
| Muted text | `#B3A69E` |
| Accent (ember) | `#FF6B2C` |
| Accent hover | `#FF8250` |
| Accent soft | `rgba(255, 107, 44, 0.14)` |
| On-accent text | `#1A120E` (dark text: 6.50:1 on `#FF6B2C`; white fails at 2.84:1) |

Status colours (success / warning / danger and colour-blind alternatives) stay as defined in `tokens.css`. Do not use ember for success, error, warning, open/closed, or neutral status badges (`.status-neutral` uses warm-neutral `--surface-muted` / `--text-muted`).

### Ember scale (from the accent family)
| Step | Light | Dark |
|---|---|---|
| 50 | `#FFF7F3` | `#2A1C16` |
| 100 | `#FFF0E8` | `#3A2318` |
| 200 | `#FFDCCB` | `#5A3221` |
| 300 | `#FFBE9D` | `#8A4528` |
| 400 | `#F07A45` | `#E06A3A` |
| 500 (accent) | `#C23F0C` | `#FF6B2C` |
| 600 | `#A93609` | `#FF8250` |
| 700 | `#8A2C08` | `#FF9A73` |
| 800 | `#642107` | `#FFC0A8` |
| 900 | `#3D1608` | `#FFE3D8` |

## Glow rules

Tokens: `--glow-color`, `--glow-sm`, `--glow-md`, `--gradient-hero` (derived via `color-mix()` from `--accent` so changing `--ember-500` updates the whole theme in one place). Neutral elevation tokens: `--shadow-card`, `--shadow-thumb`.

Use the ember glow **only** on:
- active bottom-taskbar indicator
- primary buttons on hover/focus/press
- focus rings (outline stays clearly visible)
- Home hero background wash (`--gradient-hero`)
- important notice banner (tinted surface, glowing left edge)
- shared/event cards on hover and press only
- links and selected states (segmented controls, toggles when on)

Do **not** use glow on body text, form fields at rest, status badges, neutral cards at rest, charts, tables, or long paragraphs. Light mode is very subtle; dark mode is slightly stronger. High-contrast mode disables glows/gradients and uses solid stronger borders. Reduce-motion removes transitions. Glow transitions are short (150–200ms).

## Typography
- One family: Inter, fallback `Segoe UI`, then Arial, sans-serif.
- Use the root text-size setting: S = 14px, M = 16px, L = 18px. Layouts use `rem` where it matters.
- Calm hierarchy: sentence case for headings, short lines, generous spacing. Bold text is an accessibility preference, not a default.

## Logo placement
- Use the IEDC mark/text lockup in the **top-left** of the app or material.
- Keep clear space around it (at least the height of the `IEDC` mark). Do not put it over busy photos or glows.
- App currently uses a text placeholder (`IEDC`) until the real logo is supplied.

## Posters, Instagram posts, stickers, merch
- Background: warm off-white (`#FAF7F5`) or deep warm-charcoal (`#141110`).
- Use **one** ember accent from the scale, not multiple bright colours. Ember is for the key message/CTA/underline only.
- Put the logo in the same corner (top-left), use one font family, and leave lots of whitespace.
- For dark artwork use the brighter accent (`#FF6B2C`) and dark text (`#1A120E`) on ember; for light artwork use `#C23F0C` with white text on ember.
- Do not imitate flames or neon. The "glow" is a soft warm halo, never a dramatic effect.

## Do / Don't
**Do:** warm neutral backgrounds; lots of whitespace; one ember accent; subtle halo on key elements only; accessible contrast; same logo corner; match light/dark pairs.
**Don't:** neon gradients, heavy shadows, animated pulsing, ember status badges, multiple accents, random logo placement, tiny low-contrast text, glow on every card.
