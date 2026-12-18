/**
 * Theme tokens (single source of truth alongside web/src/styles/tokens.css).
 * Default accent: ember orange (#E8590C) — change ONLY here + tokens.css :root --accent.
 * Keep in sync with docs/DESIGN_SYSTEM.md and web/src/styles/tokens.css.
 */
export const theme = {
  colors: {
    bg: "#FFFFFF",
    bgSoft: "#F7F8FA",
    surface: "#FFFFFF",
    surfaceMuted: "#F2F4F7",
    border: "#E6E8EB",
    borderStrong: "#D7DBE0",
    text: "#1F2933",
    textMuted: "#6B7280",
    accent: "#D9480F", // ember orange (brand accent) — single place to change
    accentSoft: "#FDEFE8",
    success: "#2E7D5B",
    warning: "#C89B3C",
    danger: "#D96C6C",
    focus: "#D9480F",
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
