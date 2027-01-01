"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AdminGuard } from "../AdminGuard";
import { features } from "../../../config/features";
import type { Event } from "../../../lib/types";

const EMPTY_FORM = {
  title: "",
  description: "",
  date: "",
  venue: "",
  registrationOpen: true,
  capacity: "",
  poster: "",
  fee: "",
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export default function AdminEventsPage() {
  const [items, setItems] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function fetchEvents(): Promise<Event[]> {
    const res = await fetch("/api/events", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load events");
    const json = (await res.json()) as { data?: Event[] };
    return json.data || [];
  }

  useEffect(() => {
    let active = true;
    fetchEvents()
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Failed to load events");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function startEdit(ev: Event) {
    setEditingId(ev.id);
    setForm({
      title: ev.title || "",
      description: ev.description || "",
      date: toLocalInput(ev.date || ev.startAt),
      venue: ev.venue || "",
      registrationOpen: !!ev.registrationOpen,
      capacity: typeof ev.capacity === "number" ? String(ev.capacity) : "",
      poster: ev.posterUrl || "",
      fee: typeof ev.fee === "number" && ev.fee > 0 ? String(ev.fee) : "",
    });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        description: form.description,
        date: form.date,
        venue: form.venue,
        registrationOpen: form.registrationOpen,
        poster: form.poster || undefined,
      };
      if (form.capacity.trim()) payload.capacity = Number(form.capacity);
      else if (editingId) payload.capacity = null;
      if (features.paidEvents) {
        payload.fee = form.fee === "" ? 0 : Number(form.fee);
      }
      const res = await fetch(
        editingId ? `/api/events/${encodeURIComponent(editingId)}` : "/api/events",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || "Failed to save event");
      resetForm();
      setItems(await fetchEvents());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save event");
    } finally {
      setSaving(false);
    }
  }

  async function del(ev: Event) {
    if (!window.confirm(`Delete event "${ev.title}"? This cannot be undone.`)) return;
    setError("");
    setBusyId(`delete:${ev.id}`);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(ev.id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || "Failed to delete event");
      if (editingId === ev.id) resetForm();
      setItems(await fetchEvents());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete event");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleOpen(ev: Event) {
    setError("");
    setBusyId(`toggle:${ev.id}`);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(ev.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationOpen: !ev.registrationOpen }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message || "Failed to update event");
      setItems(await fetchEvents());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update event");
    } finally {
      setBusyId(null);
    }
  }

  async function retry() {
    setLoading(true);
    setError("");
    try {
      setItems(await fetchEvents());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminGuard section="events">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Manage Events</h1>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>

        <section className="card" style={{ padding: 16 }} aria-labelledby="event-form-title">
          <h2 id="event-form-title" style={{ margin: "0 0 10px", fontSize: 16 }}>
            {editingId ? "Edit event" : "Create event"}
          </h2>
          <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
            <label className="field-label">
              <span>Title</span>
              <input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} required />
            </label>
            <label className="field-label">
              <span>Description</span>
              <textarea className="textarea" value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} required />
            </label>
            <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
              <label className="field-label">
                <span>Date & time</span>
                <input className="input" type="datetime-local" value={form.date} onChange={(e) => set("date", e.target.value)} required />
              </label>
              <label className="field-label">
                <span>Venue</span>
                <input className="input" value={form.venue} onChange={(e) => set("venue", e.target.value)} required />
              </label>
              <label className="field-label">
                <span>Capacity (optional)</span>
                <input className="input" type="number" min="1" value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />
              </label>
              <label className="field-label">
                <span>Poster URL (optional)</span>
                <input className="input" value={form.poster} onChange={(e) => set("poster", e.target.value)} placeholder="/images/... or https://..." />
              </label>
              {features.paidEvents ? (
                <label className="field-label">
                  <span>Fee (INR, 0 = free)</span>
                  <input className="input" type="number" min="0" step="1" value={form.fee} onChange={(e) => set("fee", e.target.value)} />
                </label>
              ) : null}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
              <input
                type="checkbox"
                checked={form.registrationOpen}
                onChange={(e) => set("registrationOpen", e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              Registration open
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Save changes" : "Create event"}
              </button>
              {editingId ? (
                <button type="button" className="btn btn-ghost" disabled={saving} onClick={resetForm}>
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>
        </section>

        {error ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: "0 0 8px", color: "var(--danger)", fontSize: 14 }}>{error}</p>
            <button type="button" className="btn" onClick={() => void retry()}>Try again</button>
          </div>
        ) : null}

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading events...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No events yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Create the first event using the form above.
            </p>
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {items.map((ev) => {
              const busy = busyId?.endsWith(`:${ev.id}`);
              return (
                <li key={ev.id} className="card" style={{ padding: 14 }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 16 }}>{ev.title}</strong>
                        <span className={`status-pill ${ev.registrationOpen ? "status-open" : "status-closed"}`}>
                          {ev.registrationOpen ? "Registration open" : "Registration closed"}
                        </span>
                      </div>
                      <p style={{ margin: "6px 0", fontSize: 14, lineHeight: 1.6 }}>{ev.description}</p>
                      <small className="muted" style={{ display: "block" }}>
                        {ev.date || ev.startAt} · {ev.venue}
                        {typeof ev.capacity === "number" ? ` · ${ev.registeredCount ?? 0}/${ev.capacity} registered` : ""}
                        {features.paidEvents
                          ? ` · ${typeof ev.fee === "number" && ev.fee > 0 ? `₹${ev.fee}` : "Free"}`
                          : ""}
                      </small>
                      {ev.posterUrl ? (
                        <small className="muted" style={{ display: "block", marginTop: 4, overflowWrap: "anywhere" }}>
                          Poster: {ev.posterUrl}
                        </small>
                      ) : null}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <Link
                        href={`/admin/events/${encodeURIComponent(ev.id)}/registrations`}
                        className="btn"
                        style={{ minHeight: 38, padding: "8px 12px", fontSize: 13 }}
                      >
                        Registrations
                      </Link>
                      <Link
                        href={`/admin/events/${encodeURIComponent(ev.id)}/attendance`}
                        className="btn"
                        style={{ minHeight: 38, padding: "8px 12px", fontSize: 13 }}
                      >
                        Attendance
                      </Link>
                      <Link
                        href={`/admin/events/${encodeURIComponent(ev.id)}/certificates`}
                        className="btn"
                        style={{ minHeight: 38, padding: "8px 12px", fontSize: 13 }}
                      >
                        Certificates
                      </Link>
                      <button type="button" className="btn" disabled={busy} onClick={() => startEdit(ev)} style={{ minHeight: 38, padding: "8px 12px", fontSize: 13 }}>
                        Edit
                      </button>
                      <button type="button" className="btn" disabled={busy} onClick={() => void toggleOpen(ev)} style={{ minHeight: 38, padding: "8px 12px", fontSize: 13 }}>
                        {ev.registrationOpen ? "Close registration" : "Open registration"}
                      </button>
                      <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void del(ev)} style={{ minHeight: 38, padding: "8px 12px", fontSize: 13 }}>
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AdminGuard>
  );
}
