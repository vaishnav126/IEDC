"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { listNotices } from "../../lib/api";
import { formatDateTime } from "../../lib/utils";
import type { Notice } from "../../lib/types";

type LoadState = "loading" | "ready" | "error";

export default function NoticesPage() {
  const [state, setState] = useState<LoadState>("loading");
  const [items, setItems] = useState<Notice[]>([]);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      setError("");
      const res = await listNotices({ pinnedFirst: true });
      if (!active) return;
      if (res.error) { setError(res.error.message); setState("error"); return; }
      setItems(res.data || []);
      setState("ready");
    })();
    return () => { active = false; };
  }, [reloadKey]);

  const sorted = useMemo(() => {
    return [...items].sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.createdAt || b.date || 0).getTime() - new Date(a.createdAt || a.date || 0).getTime();
    });
  }, [items]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>IEDC</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Notice Board</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Official announcements and important updates from IEDC.
        </p>
      </section>

      {state === "loading" ? (
        <section className="card" style={{ padding: 16 }}>
          <div style={{ display: "grid", gap: 10 }}>
            {[0,1,2].map((i) => <div key={i} style={{ height: 72, borderRadius: 12, background: "var(--surface-muted)", border: "1px solid var(--border)" }} />)}
          </div>
        </section>
      ) : null}

      {state === "error" ? (
        <section className="card" style={{ padding: 20 }} role="alert">
          <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Could not load notices</h2>
          <p className="muted" style={{ margin: "0 0 14px" }}>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
        </section>
      ) : null}

      {state === "ready" ? (
        <section style={{ display: "grid", gap: 10 }}>
          {sorted.length === 0 ? (
            <div className="card" style={{ padding: 24, textAlign: "center" }}>
              <p style={{ margin: 0, fontWeight: 600 }}>No notices yet</p>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>New announcements will appear here.</p>
            </div>
          ) : sorted.map((n) => (
            <Link key={n.id} href={`/notices/${encodeURIComponent(n.id)}`} className="card" style={{ padding: 16, display: "block", textDecoration: "none" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                {n.pinned ? <span className="status-pill status-warn">Pinned</span> : null}
                {n.category ? <span className="status-pill status-neutral">{n.category}</span> : null}
              </div>
              <h2 style={{ margin: 0, fontSize: 18, color: "var(--text)" }}>{n.title}</h2>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.6 }}>
                {(n.body || "").length > 140 ? `${n.body.slice(0, 140)}…` : n.body}
              </p>
              <div className="muted" style={{ marginTop: 10, fontSize: 12 }}>{formatDateTime(n.createdAt || n.date || "")}</div>
            </Link>
          ))}
        </section>
      ) : null}
    </div>
  );
}
