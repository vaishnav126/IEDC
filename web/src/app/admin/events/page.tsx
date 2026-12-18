"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AdminGuard } from "../AdminGuard";

type EventItem = {
  id: string; title: string; description: string; venue: string; date?: string; startAt?: string;
  registrationOpen: boolean; capacity?: number; posterUrl?: string;
};

export default function AdminEventsPage() {
  const router = useRouter();
  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "", description: "", date: "", venue: "", registrationOpen: true, capacity: "", poster: "", fee: "",
  });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load events");
      const json = (await res.json()) as { data: EventItem[] };
      setItems(json.data || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load events"); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function create(e: FormEvent) {
    e.preventDefault(); setSaving(true); setError("");
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        description: form.description,
        date: form.date,
        venue: form.venue,
        registrationOpen: form.registrationOpen,
        poster: form.poster || undefined,
        fee: form.fee === "" ? 0 : Number(form.fee),
      };
      if (form.capacity) payload.capacity = Number(form.capacity);
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Failed to create event");
      setForm({ title: "", description: "", date: "", venue: "", registrationOpen: true, capacity: "", poster: "", fee: "" });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to create event"); }
    finally { setSaving(false); }
  }

  async function del(id: string) {
    setError("");
    try {
      const res = await fetch(`/api/events/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to delete event");
      }
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to delete event"); }
  }

  async function toggleOpen(item: EventItem) {
    setError("");
    try {
      const res = await fetch(`/api/events/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationOpen: !item.registrationOpen }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Failed to update event");
      }
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to update event"); }
  }

  return (
    <AdminGuard>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ margin: 0, flex: 1 }}>Manage Events</h1>
        <button type="button" onClick={() => router.push("/admin")}>Back</button>
      </div>
      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <h2 style={{ marginTop: 0, fontSize: 16 }}>Create event</h2>
        <form onSubmit={create} style={{ display: "grid", gap: 10 }}>
          <input aria-label="Title" placeholder="Title" value={form.title} onChange={(e) => set("title", e.target.value)} required />
          <textarea aria-label="Description" placeholder="Description" value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} required />
          <input aria-label="Date" type="datetime-local" value={form.date} onChange={(e) => set("date", e.target.value)} required />
          <input aria-label="Venue" placeholder="Venue" value={form.venue} onChange={(e) => set("venue", e.target.value)} required />
          <input aria-label="Capacity" type="number" min="1" placeholder="Capacity (optional)" value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />
          <input aria-label="Poster URL" placeholder="Poster URL (optional)" value={form.poster} onChange={(e) => set("poster", e.target.value)} />
          <input aria-label="Fee (INR)" type="number" min="0" step="1" placeholder="Fee in INR (0 = free)" value={form.fee} onChange={(e) => set("fee", e.target.value)} />
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={form.registrationOpen} onChange={(e) => set("registrationOpen", e.target.checked)} /> Registration open
          </label>
          <button type="submit" disabled={saving}>{saving ? "Saving..." : "Create"}</button>
        </form>
      </div>
      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
      {loading ? <p className="muted">Loading...</p> : null}
      {!loading && items.length === 0 ? <p className="muted">No events yet.</p> : null}
      <div style={{ display: "grid", gap: 10 }}>
        {items.map((ev) => (
          <div key={ev.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <strong>{ev.title}</strong>
                <p style={{ margin: "6px 0" }}>{ev.description}</p>
                <small className="muted">{ev.date || ev.startAt} - {ev.venue} - {ev.registrationOpen ? "Open" : "Closed"} - {(typeof (ev as any).fee === "number" && (ev as any).fee > 0) ? `₹${(ev as any).fee}` : "Free"}</small>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                <button type="button" onClick={() => toggleOpen(ev)}>{ev.registrationOpen ? "Close" : "Open"}</button>
                <button type="button" onClick={() => del(ev.id)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AdminGuard>
  );
}

