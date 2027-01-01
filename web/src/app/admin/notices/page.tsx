"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdminGuard } from "../AdminGuard";

type Notice = { id: string; title: string; body: string; pinned: boolean; createdAt?: string; date?: string };

export default function AdminNoticesPage() {
  const router = useRouter();
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/notices", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load notices");
      const json = (await res.json()) as { data: Notice[] };
      setItems(json.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load notices");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, pinned }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Failed to create notice");
      setTitle(""); setBody(""); setPinned(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create notice");
    } finally {
      setSaving(false);
    }
  }

  async function del(id: string) {
    setError("");
    try {
      const res = await fetch(`/api/notices/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to delete notice");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete notice");
    }
  }

  async function togglePinned(item: Notice) {
    setError("");
    try {
      const res = await fetch(`/api/notices/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: !item.pinned }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to update notice");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update notice");
    }
  }

  return (
    <AdminGuard section="notices">
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ margin: 0, flex: 1 }}>Manage Notices</h1>
        <button type="button" onClick={() => router.push("/admin")}>Back</button>
      </div>
      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 16 }}>Create notice</h2>
        <form onSubmit={create} style={{ display: "grid", gap: 10 }}>
          <input aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <textarea aria-label="Body" placeholder="Body" value={body} onChange={(e) => setBody(e.target.value)} rows={4} required />
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Pin to top
          </label>
          <button type="submit" disabled={saving}>{saving ? "Saving..." : "Create"}</button>
        </form>
      </div>
      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
      {loading ? <p className="muted">Loading...</p> : null}
      {!loading && items.length === 0 ? <p className="muted">No notices yet.</p> : null}
      <div style={{ display: "grid", gap: 10 }}>
        {items.map((n) => (
          <div key={n.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <strong>{n.title}</strong> {n.pinned ? <span style={{ fontSize: 11, background: "var(--surface-muted)", padding: "2px 6px", borderRadius: 8 }}>Pinned</span> : null}
                <p style={{ margin: "6px 0", whiteSpace: "pre-wrap" }}>{n.body}</p>
                <small className="muted">{n.createdAt || n.date}</small>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                <button type="button" onClick={() => togglePinned(n)}>{n.pinned ? "Unpin" : "Pin"}</button>
                <button type="button" onClick={() => del(n.id)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AdminGuard>
  );
}

