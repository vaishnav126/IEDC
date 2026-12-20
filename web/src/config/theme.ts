/**
 * Theme tokens (single source of truth alongside web/src/styles/tokens.css).
 * Ember Glow theme. Accent is defined ONCE here and in tokens.css (:root --ember-500 / --accent).
 * Keep in sync with docs/DESIGN_SYSTEM.md and web/src/styles/tokens.css.
 */
export const theme = {
  colors: {
    bg: "#FFFFFF",
    bgSoft: "#FAF7F5",
    surface: "#FFFFFF",
    surfaceMuted: "#F3EEEA",
    border: "#E7DED8",
    borderStrong: "#D4C8C0",
    text: "#1F1A17",
    textMuted: "#6B605A",
    accent: "#C23F0C", // ember accent (brand) — slightly darkened from #D9480F for WCAG AA contrast
    accentHover: "#A93609",
    accentSoft: "#FFF0E8",
    accentContrast: "#FFFFFF",
    success: "#2E7D5B",
    warning: "#B7791F",
    danger: "#C84B4B",
    focus: "#C23F0C",
  },
  ember: {
    50: "#FFF7F3",
    100: "#FFF0E8",
    200: "#FFDCCB",
    300: "#FFBE9D",
    400: "#F07A45",
    500: "#C23F0C",
    600: "#A93609",
    700: "#8A2C08",
    800: "#642107",
    900: "#3D1608",
  },
  glow: {
    color: "rgba(194, 63, 12, 0.18)",
    sm: "0 2px 10px rgba(194, 63, 12, 0.10), 0 0 0 1px rgba(194, 63, 12, 0.06)",
    md: "0 6px 22px rgba(194, 63, 12, 0.16), 0 0 0 1px rgba(194, 63, 12, 0.08)",
  },
  wash: {
    page: "rgba(194, 63, 12, 0.09)",      // top-of-page tint (light ~9%, dark ~13% via token)
    hero: "rgba(194, 63, 12, 0.16)",      // home hero stronger wash
    surfaceTint: "rgba(194, 63, 12, 0.04)",
  },
  radius: {
    card: "16px",
    control: "12px",
    pill: "999px",
  },
  layout: {
    maxWidth: "1100px",
    bottomBarHeight: "72px",
  },
} as const;

export type AppTheme = typeof theme;
