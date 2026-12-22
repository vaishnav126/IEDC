"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { BOTTOM_NAV_ITEMS } from "../../config/navigation";

/**
 * Bottom taskbar. Items and order come from config (BOTTOM_NAV_ITEMS).
 * Active tab follows the current route (exact match for "/", prefix match for others).
 */
function isActive(pathname: string, href: string) {
  const base = href.split("?")[0] || href;
  if (base === "/") return pathname === "/";
  return pathname === base || pathname.startsWith(base + "/");
}

function TabIcon({ icon }: { icon: string }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    focusable: "false" as const,
    style: { display: "block" } as CSSProperties,
  };

  switch (icon) {
    case "home":
      return (
        <svg {...common}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.8V21h14V9.8" />
          <path d="M9 21v-6h6v6" />
        </svg>
      );
    case "clipboard-check":
      return (
        <svg {...common}>
          <path d="M9 4h6" />
          <path d="M9 2h6v4H9z" />
          <path d="M8 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2" />
          <path d="m9 14 2 2 4-5" />
        </svg>
      );
    case "user":
      return (
        <svg {...common}>
          <path d="M20 21a8 8 0 0 0-16 0" />
          <circle cx="12" cy="8" r="4" />
        </svg>
      );
    case "graduation-cap":
      return (
        <svg {...common}>
          <path d="m2 9 10-5 10 5-10 5L2 9Z" />
          <path d="M6 11v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-3" />
          <path d="M22 9v4" />
        </svg>
      );
    case "phone":
      return (
        <svg {...common}>
          <path d="M22 16.9v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07A19.5 19.5 0 0 1 5.17 12.8 19.8 19.8 0 0 1 2.11 4.14 2 2 0 0 1 4.09 2h3a2 2 0 0 1 2 1.72c.13 1 .37 1.98.72 2.92a2 2 0 0 1-.45 2.11L8.09 10a16 16 0 0 0 5.91 5.91l1.27-1.27a2 2 0 0 1 2.11-.45c.94.35 1.92.59 2.92.72A2 2 0 0 1 22 16.9Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

export function BottomTaskbar() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Main navigation"
      className="app-bottom-bar"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        borderTop: "1px solid var(--surface-tint-border)",
        background: "color-mix(in srgb, var(--surface-tint) 94%, transparent)",
        backdropFilter: "blur(8px)",
        padding: "8px 10px calc(8px + env(safe-area-inset-bottom))",
        zIndex: 50,
      }}
    >
      <div
        style={{
          maxWidth: 560,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: `repeat(${BOTTOM_NAV_ITEMS.length}, minmax(0, 1fr))`,
          gap: 4,
          alignItems: "end",
        }}
      >
        {BOTTOM_NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const primary = !!item.primary;
          const activeTint = active && !primary;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              style={{
                minHeight: 56,
                minWidth: 0,
                borderRadius: 14,
                border:
                  "1px solid " +
                  (primary
                    ? "var(--accent)"
                    : activeTint
                      ? "color-mix(in srgb, var(--accent) 18%, var(--border))"
                      : "transparent"),
                background: primary ? "var(--accent)" : activeTint ? "var(--accent-soft)" : "transparent",
                color: primary ? "var(--accent-contrast)" : active ? "var(--accent)" : "var(--text-muted)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                padding: "6px 4px",
                fontSize: 11,
                fontWeight: primary || active ? 600 : 500,
                lineHeight: 1.1,
                textAlign: "center",
                boxShadow: activeTint ? "var(--glow-sm)" : "none",
              }}
            >
              <span
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 24,
                  height: 24,
                }}
              >
                <TabIcon icon={item.icon} />
                {active && !primary ? (
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      bottom: -5,
                      width: 14,
                      height: 3,
                      borderRadius: 999,
                      background: "var(--accent)",
                    }}
                  />
                ) : null}
              </span>
              <span
                style={{
                  display: "block",
                  maxWidth: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
