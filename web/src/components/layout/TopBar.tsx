"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { MENU_ITEMS } from "../../config/navigation";
import { siteConfig } from "../../config/site";

type TopBarProps = {
  userName?: string;
};

type MeResponse = { data?: { name?: string; id?: string } };

const AUTH_HINT_KEY = "iedc_signed_out";

function readSignedOutHint(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(AUTH_HINT_KEY) === "1";
}

function writeSignedOutHint(value: boolean) {
  if (typeof window === "undefined") return;
  if (value) window.localStorage.setItem(AUTH_HINT_KEY, "1");
  else window.localStorage.removeItem(AUTH_HINT_KEY);
}

export function TopBar({ userName }: TopBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [resolvedName, setResolvedName] = useState<string | undefined>(userName);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      // Local hint lets sign-out work even when /api/me is a stub returning a mock user.
      if (readSignedOutHint()) {
        if (!active) return;
        setSignedIn(false);
        setResolvedName(undefined);
        setAuthChecked(true);
        return;
      }
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (!active) return;
        if (!res.ok) {
          setSignedIn(false);
          setResolvedName(undefined);
        } else {
          const json = (await res.json()) as MeResponse;
          const name = json.data?.name;
          setSignedIn(!!json.data?.id || !!name);
          setResolvedName(name || userName);
        }
      } catch {
        if (!active) return;
        setSignedIn(false);
        setResolvedName(undefined);
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [userName, pathname]);

  // Close on outside click.
  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      const root = rootRef.current;
      if (root && !root.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  // Close on Escape.
  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  // Close menu on route change.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function handleAuthAction() {
    setMenuOpen(false);
    if (signedIn) {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {
        // Ignore network errors; still clear local session hint.
      }
      writeSignedOutHint(true);
      setSignedIn(false);
      setResolvedName(undefined);
      router.push("/profile");
      router.refresh();
      return;
    }

    writeSignedOutHint(false);
    router.push("/profile");
  }

  function onMenuItemClick(_itemKey: string, authAction?: "sign-in-out") {
    if (authAction === "sign-in-out") {
      void handleAuthAction();
      return;
    }
    setMenuOpen(false);
  }

  const menuId = "topbar-menu";

  return (
    <header className="card" style={{ padding: "14px 16px", marginBottom: 16, position: "relative", zIndex: 40, background: "var(--surface-tint)", borderColor: "var(--surface-tint-border)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div
            aria-hidden
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "var(--accent-soft)",
              border: "1px solid color-mix(in srgb, var(--accent) 22%, var(--border))",
              display: "grid",
              placeItems: "center",
              fontWeight: 700,
              fontSize: 12,
              color: "var(--accent)",
              flexShrink: 0,
            }}
            title="Logo placeholder"
          >
            {/* TODO(brand): replace with real IEDC TEC logo image */}
            {siteConfig.shortName}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, lineHeight: 1.2 }}>{siteConfig.name}</div>
            <div className="muted" style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {siteConfig.collegeName}
            </div>
          </div>
        </Link>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>

          <Link href="/profile" className="muted" style={{ fontSize: 14, whiteSpace: "nowrap" }}>
            {resolvedName ? `Hi, ${resolvedName.split(" ")[0]}` : "Login"}
          </Link>

          <div ref={rootRef} style={{ position: "relative" }}>
            <button
              ref={buttonRef}
              type="button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((v) => !v)}
              className="card"
              style={{
                width: 40,
                height: 40,
                background: menuOpen ? "var(--accent-soft)" : "var(--surface)",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                color: menuOpen ? "var(--accent)" : "var(--text)",
                borderColor: menuOpen ? "color-mix(in srgb, var(--accent) 20%, var(--border))" : "var(--border)",
              }}
            >
              <MenuIcon open={menuOpen} />
            </button>

            {menuOpen ? (
              <div
                id={menuId}
                role="menu"
                aria-label="Main menu"
                style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  right: 0,
                  width: "min(260px, calc(100vw - 32px))",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 14,
                  boxShadow: "var(--shadow-card)",
                  padding: 6,
                }}
              >
                {MENU_ITEMS.map((item) => {
                  const isAuth = item.authAction === "sign-in-out";
                  const label = isAuth ? (signedIn ? "Sign out" : "Sign in") : item.label;
                  const icon = isAuth ? (signedIn ? "log-out" : "log-in") : item.icon;

                  if (isAuth) {
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitem"
                        onClick={() => onMenuItemClick(item.key, item.authAction)}
                        style={menuItemStyle}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-soft)")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        <span style={menuIconChipStyle} aria-hidden="true"><MenuItemIcon icon={icon} /></span>
                        <span>{authChecked ? label : "Sign in / out"}</span>
                      </button>
                    );
                  }

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      role="menuitem"
                      onClick={() => onMenuItemClick(item.key)}
                      style={{ ...menuItemStyle, textDecoration: "none" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-soft)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      <span style={menuIconChipStyle} aria-hidden="true"><MenuItemIcon icon={icon} /></span>
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

const menuItemStyle: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: 10,
  padding: "10px 10px",
  borderRadius: 10,
  border: "none",
  background: "transparent",
  color: "var(--text)",
  fontSize: 14,
  textAlign: "left",
  cursor: "pointer",
};

const menuIconChipStyle: CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 9,
  background: "var(--accent-soft)",
  border: "1px solid color-mix(in srgb, var(--accent) 14%, var(--border))",
  color: "var(--accent)",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {open ? (
        <>
          <path d="M6 6l12 12" />
          <path d="M18 6 6 18" />
        </>
      ) : (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      )}
    </svg>
  );
}


function MenuItemIcon({ icon }: { icon: string }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  switch (icon) {
    case "gamepad":
      return (
        <svg {...common}>
          <line x1="6" x2="10" y1="12" y2="12" />
          <line x1="8" x2="8" y1="10" y2="14" />
          <line x1="15" x2="15.01" y1="13" y2="13" />
          <line x1="18" x2="18.01" y1="11" y2="11" />
          <rect width="20" height="12" x="2" y="6" rx="2" />
        </svg>
      );
    case "lightbulb":
      return (
        <svg {...common}>
          <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
          <path d="M9 18h6" />
          <path d="M10 22h4" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 1-2.1-.06l-.15-.09a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.2a2 2 0 0 1-1 1.72l-.15.1a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.09a2 2 0 0 1 2.1-.06l.15.09a2 2 0 0 1 1 1.74V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 1 2.1.06l.15.09a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.1a2 2 0 0 1-1-1.72v-.2a2 2 0 0 1 1-1.72l.15-.1a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.09a2 2 0 0 1-2.1.06l-.15-.09a2 2 0 0 1-1-1.74V4a2 2 0 0 0-2-2Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case "list-checks":
      return (
        <svg {...common}>
          <path d="M9 6h11" />
          <path d="M9 12h11" />
          <path d="M9 18h11" />
          <path d="m4 6 1 1 2-2" />
          <path d="m4 12 1 1 2-2" />
          <path d="m4 18 1 1 2-2" />
        </svg>
      );
    case "badge-check":
      return (
        <svg {...common}>
          <circle cx="12" cy="9" r="5" />
          <path d="m9 9 2 2 4-4" />
          <path d="M8 13.5 7 22l5-2 5 2-1-8.5" />
        </svg>
      );
    case "log-in":
      return (
        <svg {...common}>
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <path d="M10 17l5-5-5-5" />
          <path d="M15 12H3" />
        </svg>
      );
    case "log-out":
      return (
        <svg {...common}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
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

