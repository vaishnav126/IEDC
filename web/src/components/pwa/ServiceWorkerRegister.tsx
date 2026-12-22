"use client";

import { useEffect } from "react";

/**
 * Registers the minimal service worker used for the offline fallback page and
 * (when enabled) push notifications. Registration failures are non-fatal.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;

    let cancelled = false;
    const register = () => {
      if (cancelled) return;
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // Offline support is best-effort; ignore registration failures.
      });
    };

    if (document.readyState === "complete") {
      register();
      return () => { cancelled = true; };
    }
    window.addEventListener("load", register);
    return () => {
      cancelled = true;
      window.removeEventListener("load", register);
    };
  }, []);

  return null;
}
