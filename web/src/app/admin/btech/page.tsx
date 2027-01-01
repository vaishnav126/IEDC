"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AdminGuard } from "../AdminGuard";
import {
  createBTechResource,
  deleteBTechResource,
  listBTechResources,
  updateBTechResource,
} from "../../../lib/api";
import { BTECH_CATEGORIES, BTECH_CATEGORY_LABELS } from "../../../config/btech";
import type { BTechCategory, BTechResource } from "../../../lib/types";
import { useToast } from "../../../components/ui/ToastProvider";

const EMPTY_FORM = {
  category: "link" as BTechCategory,
  title: "",
  description: "",
  department: "",
  semester: "",
  url: "",
  fileUrl: "",
};

export default function AdminBTechPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<BTechResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await listBTechResources();
      if (!active) return;
      if (res.error) {
        setError(res.error.message);
        setItems([]);
      } else {
        setError("");
        setItems(res.data || []);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function retry() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  function reload() {
    setReloadKey((k) => k + 1);
  }

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function startEdit(r: BTechResource) {
    setEditingId(r.id);
    setForm({
      category: r.category,
      title: r.title,
      description: r.description || "",
      department: r.department || "",
      semester: r.semester || "",
      url: r.url || "",
      fileUrl: r.fileUrl || "",
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    if (form.title.trim().length < 2) {
      setError("Title is required.");
      return;
    }
    const payload = {
      category: form.category,
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      department: form.department.trim() || undefined,
      semester: form.semester.trim() || undefined,
      url: form.url.trim() || undefined,
      fileUrl: form.fileUrl.trim() || undefined,
    };
    setSaving(true);
    const res = editingId
      ? await updateBTechResource(editingId, payload)
      : await createBTechResource(payload);
    setSaving(false);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    showToast(editingId ? "Resource updated." : "Resource added.", "success");
    resetForm();
    reload();
  }

  async function remove(r: BTechResource) {
    if (!window.confirm(`Delete "${r.title}" from B.Tech resources?`)) return;
    setBusy(`delete:${r.id}`);
    setError("");
    const res = await deleteBTechResource(r.id);
    setBusy(null);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    if (editingId === r.id) resetForm();
    showToast("Resource deleted.", "success");
    reload();
  }

  const q = query.trim().toLowerCase();
  const filtered = items.filter((r) => {
    if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
    if (!q) return true;
    return `${r.title} ${r.description || ""} ${r.department || ""} ${r.semester || ""}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <AdminGuard section="btech">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Manage B.Tech Resources</h1>
          <Link href="/btech" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            View public page
          </Link>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          Add, edit, or remove B.Tech links, notes, and files grouped by category. Changes appear on
          the public B.Tech page immediately in mock data.
        </p>

        {error ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p>
          </div>
        ) : null}

        <section className="card" style={{ padding: 16 }} aria-labelledby="btech-form-title">
          <h2 id="btech-form-title" style={{ margin: "0 0 10px", fontSize: 18 }}>
            {editingId ? "Edit resource" : "Add resource"}
          </h2>
          <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
              <label className="field-label">
                <span>Category</span>
                <select className="select" value={form.category} onChange={(e) => set("category", e.target.value as BTechCategory)}>
                  {BTECH_CATEGORIES.map((c) => <option key={c} value={c}>{BTECH_CATEGORY_LABELS[c]}</option>)}
                </select>
              </label>
              <label className="field-label">
                <span>Title</span>
                <input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} required maxLength={160} />
              </label>
              <label className="field-label">
                <span>Department (optional)</span>
                <input className="input" value={form.department} onChange={(e) => set("department", e.target.value)} maxLength={120} />
              </label>
              <label className="field-label">
                <span>Semester (optional)</span>
                <input className="input" value={form.semester} onChange={(e) => set("semester", e.target.value)} maxLength={40} placeholder="e.g. S6" />
              </label>
            </div>
            <label className="field-label">
              <span>Notes / description (optional)</span>
              <textarea className="textarea" value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} maxLength={1000} />
            </label>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
              <label className="field-label">
                <span>Link URL (optional)</span>
                <input className="input" value={form.url} onChange={(e) => set("url", e.target.value)} maxLength={500} placeholder="https://..." />
              </label>
              <label className="field-label">
                <span>File URL (optional)</span>
                <input className="input" value={form.fileUrl} onChange={(e) => set("fileUrl", e.target.value)} maxLength={500} placeholder="https://... or /path" />
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Save changes" : "Add resource"}
              </button>
              {editingId ? (
                <button type="button" className="btn btn-ghost" disabled={saving} onClick={resetForm}>
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="card" style={{ padding: 16 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
            <label className="field-label" style={{ flex: "1 1 220px" }}>
              <span>Search resources</span>
              <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title, notes, department" />
            </label>
            <label className="field-label" style={{ minWidth: 200 }}>
              <span>Category filter</span>
              <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All categories</option>
                {BTECH_CATEGORIES.map((c) => <option key={c} value={c}>{BTECH_CATEGORY_LABELS[c]}</option>)}
              </select>
            </label>
          </div>
        </section>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading B.Tech resources...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No B.Tech resources yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Add the first resource using the form above. The public page will show an honest empty
              state until then.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No matching resources</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Try a different search or category.
            </p>
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {filtered.map((r) => (
              <li key={r.id} className="card" style={{ padding: 14 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                    <span className="pill">{BTECH_CATEGORY_LABELS[r.category] || r.category}</span>
                    <h2 style={{ margin: "8px 0 4px", fontSize: 16 }}>{r.title}</h2>
                    {r.description ? <p className="muted" style={{ margin: "0 0 4px", fontSize: 13, lineHeight: 1.6 }}>{r.description}</p> : null}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {[r.department, r.semester].filter(Boolean).join(" · ") || "All departments"}
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6, fontSize: 12 }}>
                      {r.url ? <span style={{ overflowWrap: "anywhere" }}>Link: {r.url}</span> : null}
                      {r.fileUrl ? <span style={{ overflowWrap: "anywhere" }}>File: {r.fileUrl}</span> : null}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" className="btn" disabled={busy !== null} onClick={() => startEdit(r)} style={{ minHeight: 38, padding: "8px 12px" }}>
                      Edit
                    </button>
                    <button type="button" className="btn btn-danger" disabled={busy !== null} onClick={() => void remove(r)} style={{ minHeight: 38, padding: "8px 12px" }}>
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminGuard>
  );
}
