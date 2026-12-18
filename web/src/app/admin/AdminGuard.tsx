"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ADMIN_POSTS } from "../../config/roles";

type Me = { post?: string };

/**
 * Client-side guard for admin pages. Server APIs still enforce roles; this guard
 * only prevents rendering admin UI for non-admin users.
 */
export function AdminGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (res.status === 401) {
          if (active) { setState("denied"); router.replace("/profile"); }
          return;
        }
        if (!res.ok) throw new Error("Failed to verify access");
        const json = (await res.json()) as { data?: Me };
        const post = json?.data?.post;
        if (!post || !(ADMIN_POSTS as readonly string[]).includes(post)) {
          if (active) { setState("denied"); router.replace("/"); }
          return;
        }
        if (active) setState("ok");
      } catch {
        if (active) { setState("denied"); router.replace("/"); }
      }
    })();
    return () => { active = false; };
  }, [router]);

  if (state === "loading") return <div className="card" style={{ padding: 20 }}><p className="muted">Checking access...</p></div>;
  if (state === "denied") return <div className="card" style={{ padding: 20 }}><p className="muted">Redirecting...</p></div>;
  return <>{children}</>;
}
