import type { ReactNode } from "react";
import "../styles/globals.css";
import { AppShell } from "../components/layout/AppShell";
import { ClientProviders } from "../components/Providers";
import { siteConfig } from "../config/site";

export const metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    apple: "/icon-192.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#C23F0C",
};

const themeInitScript = `
(function () {
  try {
    var raw = localStorage.getItem('iedc_prefs_v1');
    var prefs = raw ? JSON.parse(raw) : null;
    var theme = (prefs && prefs.theme) || 'system';
    var textSize = (prefs && prefs.textSize) || 'm';
    var highContrast = !!(prefs && prefs.highContrast);
    var reduceMotion = !!(prefs && prefs.reduceMotion);
    var colorBlind = !!(prefs && prefs.colorBlind);
    var boldText = !!(prefs && prefs.boldText);
    var resolved = theme;
    if (theme === 'system') {
      resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    var root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.themePreference = theme;
    root.dataset.textSize = textSize;
    root.dataset.highContrast = highContrast ? 'true' : 'false';
    root.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
    root.dataset.colorBlind = colorBlind ? 'true' : 'false';
    root.dataset.boldText = boldText ? 'true' : 'false';
    root.style.colorScheme = resolved;
    root.style.fontSize = textSize === 's' ? '14px' : textSize === 'l' ? '18px' : '16px';
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
`;

/**
 * Root layout for the web app.
 * AppShell provides the top bar and the bottom taskbar.
 * Theme script runs before paint to avoid a flash of the wrong theme.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ClientProviders>
          <AppShell>{children}</AppShell>
        </ClientProviders>
      </body>
    </html>
  );
}
