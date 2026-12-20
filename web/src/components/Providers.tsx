"use client";

import type { ReactNode } from "react";
import { PreferencesProvider } from "./theme/PreferencesProvider";
import { ToastProvider } from "./ui/ToastProvider";

export function ClientProviders({ children }: { children: ReactNode }) {
  return (
    <PreferencesProvider>
      <ToastProvider>{children}</ToastProvider>
    </PreferencesProvider>
  );
}
