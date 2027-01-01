"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminGuard } from "../AdminGuard";
import type { IdeaStatus } from "../../../lib/types";

type Idea = { id: string; title: string; description: string; status: IdeaStatus; createdBy: string; createdByName?: string; createdAt: string; reviewNote?: string };
const STATUSES: IdeaStatus[] = ["new", "reviewing", "accepted", "declined"];

export default function AdminIdeasPage() {
  const router = useRouter();
  const [items, setItems] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/ideas", { cache: "no-store" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to load ideas");
      }
      const json = (await res.json()) as { data: Idea[] };
      setItems(json.data || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load ideas"); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function setStatus(idea: Idea, status: IdeaStatus) {
    setError("");
    try {
      const res = await fetch(`/api/ideas/${idea.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to update idea");
      }
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to update idea"); }
  }

  return (
    <AdminGuard section="ideas">
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ margin: 0, flex: 1 }}>Review Ideas</h1>
        <button type="button" onClick={() => router.push("/admin")}>Back</button>
      </div>
      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
      {loading ? <p className="muted">Loading...</p> : null}
      {!loading && items.length === 0 ? <p className="muted">No ideas submitted yet.</p> : null}
      <div style={{ display: "grid", gap: 10 }}>
        {items.map((idea) => (
          <div key={idea.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6 }}>
              <strong style={{ flex: 1 }}>{idea.title}</strong>
              <span style={{ fontSize: 12, background: "var(--surface-muted)", padding: "3px 8px", borderRadius: 8 }}>{idea.status}</span>
            </div>
            <p style={{ margin: "6px 0" }}>{idea.description}</p>
            {idea.reviewNote ? <p className="muted" style={{ margin: "6px 0" }}>Note: {idea.reviewNote}</p> : null}
            <small className="muted">By {idea.createdByName || idea.createdBy} - {idea.createdAt}</small>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              {STATUSES.map((s) => (
                <button key={s} type="button" disabled={idea.status === s} onClick={() => setStatus(idea, s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AdminGuard>
  );
}

