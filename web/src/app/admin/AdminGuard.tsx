"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { canAccessAdminPanel, canAccessSection, type AdminSection } from "../../config/roles";

type Me = { post?: string };

/**
 * Client-side guard for admin pages. Server APIs remain authoritative; this
 * only prevents rendering admin UI for users without the required permission.
 */
export function AdminGuard({
  children,
  section,
}: {
  children: ReactNode;
  section?: AdminSection;
}) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      try {
        const res = await fetch("/api/me", { cache: "no-store", credentials: "include" });
        if (res.status === 401) {
          if (active) { setState("denied"); router.replace("/profile"); }
          return;
        }
        if (!res.ok) throw new Error("Failed to verify access");
        const json = (await res.json()) as { data?: Me };
        const post = (json?.data?.post as any) ?? null;
        const allowed = section ? canAccessSection(post, section) : canAccessAdminPanel(post);
        if (active) setState(allowed ? "ok" : "denied");
      } catch {
        if (active) setState("denied");
      }
    })();
    return () => { active = false; };
  }, [router, section]);

  if (state === "loading") return <p className="muted">Checking access...</p>;
  if (state === "denied") {
    return (
      <section className="card" style={{ padding: 24, textAlign: "center", display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0 }}>Access denied</h2>
        <p className="muted" style={{ margin: 0 }}>You do not have permission to view this page.</p>
      </section>
    );
  }
  return <>{children}</>;
}