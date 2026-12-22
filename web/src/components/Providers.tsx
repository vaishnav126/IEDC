"use client";

import type { ReactNode } from "react";
import { PreferencesProvider } from "./theme/PreferencesProvider";
import { ToastProvider } from "./ui/ToastProvider";
import { ServiceWorkerRegister } from "./pwa/ServiceWorkerRegister";

export function ClientProviders({ children }: { children: ReactNode }) {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <ServiceWorkerRegister />
        {children}
      </ToastProvider>
    </PreferencesProvider>
  );
}
