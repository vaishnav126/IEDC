"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type TextSize = "s" | "m" | "l";

export type AppPreferences = {
  theme: ThemePreference;
  textSize: TextSize;
  highContrast: boolean;
  reduceMotion: boolean;
  colorBlind: boolean;
  boldText: boolean;
  notifications: {
    newNotices: boolean;
    newEvents: boolean;
    eventReminders: boolean;
    certificateReady: boolean;
    ideaStatusUpdates: boolean;
  };
};

const PREFS_KEY = "iedc_prefs_v1";

export const defaultPreferences: AppPreferences = {
  theme: "system",
  textSize: "m",
  highContrast: false,
  reduceMotion: false,
  colorBlind: false,
  boldText: false,
  notifications: {
    newNotices: true,
    newEvents: true,
    eventReminders: true,
    certificateReady: true,
    ideaStatusUpdates: true,
  },
};

type PrefsContextValue = {
  prefs: AppPreferences;
  setPrefs: (next: Partial<AppPreferences>) => void;
  setNotification: (key: keyof AppPreferences["notifications"], value: boolean) => void;
  resetPrefs: () => void;
  hydrated: boolean;
};

const PrefsContext = createContext<PrefsContextValue | null>(null);

function mergePrefs(raw: unknown): AppPreferences {
  if (!raw || typeof raw !== "object") return defaultPreferences;
  const r = raw as Partial<AppPreferences> & { notifications?: Partial<AppPreferences["notifications"]> };
  return {
    ...defaultPreferences,
    ...r,
    notifications: { ...defaultPreferences.notifications, ...(r.notifications || {}) },
    theme: r.theme === "light" || r.theme === "dark" || r.theme === "system" ? r.theme : "system",
    textSize: r.textSize === "s" || r.textSize === "m" || r.textSize === "l" ? r.textSize : "m",
    boldText: r.boldText === true,
  };
}

function loadPrefs(): AppPreferences {
  if (typeof window === "undefined") return defaultPreferences;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? mergePrefs(JSON.parse(raw)) : defaultPreferences;
  } catch {
    return defaultPreferences;
  }
}

function resolvedTheme(theme: ThemePreference): "light" | "dark" {
  if (theme === "light" || theme === "dark") return theme;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "light";
}

function textSizePx(size: TextSize): string {
  if (size === "s") return "14px";
  if (size === "l") return "18px";
  return "16px";
}

export function applyPreferences(prefs: AppPreferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved = resolvedTheme(prefs.theme);
  root.dataset.theme = resolved;
  root.dataset.themePreference = prefs.theme;
  root.dataset.textSize = prefs.textSize;
  root.dataset.highContrast = prefs.highContrast ? "true" : "false";
  root.dataset.reduceMotion = prefs.reduceMotion ? "true" : "false";
  root.dataset.colorBlind = prefs.colorBlind ? "true" : "false";
  root.dataset.boldText = prefs.boldText ? "true" : "false";
  root.style.colorScheme = resolved;
  // Text-size fix: root font-size drives rem scaling app-wide (S=14, M=16, L=18).
  root.style.fontSize = textSizePx(prefs.textSize);
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefsState] = useState<AppPreferences>(defaultPreferences);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadPrefs();
    setPrefsState(loaded);
    applyPreferences(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    applyPreferences(prefs);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs, hydrated]);

  // Follow system theme when preference is "system".
  useEffect(() => {
    if (!hydrated || prefs.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyPreferences(prefs);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, [prefs, hydrated]);

  const setPrefs = useCallback((next: Partial<AppPreferences>) => {
    setPrefsState((prev) => mergePrefs({ ...prev, ...next, notifications: { ...prev.notifications, ...(next.notifications || {}) } }));
  }, []);

  const setNotification = useCallback((key: keyof AppPreferences["notifications"], value: boolean) => {
    setPrefsState((prev) => ({ ...prev, notifications: { ...prev.notifications, [key]: value } }));
  }, []);

  const resetPrefs = useCallback(() => setPrefsState(defaultPreferences), []);

  const value = useMemo(() => ({ prefs, setPrefs, setNotification, resetPrefs, hydrated }), [prefs, setPrefs, setNotification, resetPrefs, hydrated]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePreferences must be used within PreferencesProvider");
  return ctx;
}



