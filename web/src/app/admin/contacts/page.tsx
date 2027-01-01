"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AdminGuard } from "../AdminGuard";
import {
  createContact,
  deleteContact,
  listContacts,
  updateContact,
} from "../../../lib/api";
import type { Contact, ContactGroup } from "../../../lib/types";
import { useToast } from "../../../components/ui/ToastProvider";

const GROUPS: { value: ContactGroup; label: string }[] = [
  { value: "faculty", label: "Faculty Coordinators" },
  { value: "student_lead", label: "Student Leads" },
  { value: "team", label: "Team / Core" },
  { value: "general", label: "General" },
];

const GROUP_ORDER: Record<ContactGroup, number> = {
  faculty: 0,
  student_lead: 1,
  team: 2,
  general: 3,
};

function groupLabel(group: ContactGroup) {
  return GROUPS.find((g) => g.value === group)?.label || group;
}

function sortContactsClient(list: Contact[]) {
  return [...list].sort((a, b) => {
    const diff = (GROUP_ORDER[a.group] ?? 99) - (GROUP_ORDER[b.group] ?? 99);
    if (diff !== 0) return diff;
    return (a.order ?? 999) - (b.order ?? 999);
  });
}

function socialsToText(socials?: { label: string; url: string }[]) {
  return (socials || []).map((s) => `${s.label} | ${s.url}`).join("\n");
}

function parseSocials(text: string): { label: string; url: string }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, ...rest] = line.split("|");
      return { label: (label || "").trim(), url: rest.join("|").trim() };
    })
    .filter((s) => s.label && s.url);
}

const EMPTY_FORM = {
  name: "",
  role: "",
  group: "faculty" as ContactGroup,
  department: "",
  phone: "",
  email: "",
  socials: "",
};

export default function AdminContactsPage() {
  const { showToast } = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await listContacts();
      if (!active) return;
      if (res.error) {
        setError(res.error.message);
        setContacts([]);
      } else {
        setError("");
        setContacts(sortContactsClient(res.data || []));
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

  function startEdit(c: Contact) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      role: c.role,
      group: c.group,
      department: c.department || "",
      phone: c.phone || "",
      email: c.email || "",
      socials: socialsToText(c.socials),
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    if (form.name.trim().length < 2) {
      setError("Name is required.");
      return;
    }
    if (form.role.trim().length < 2) {
      setError("Role is required.");
      return;
    }
    const payload = {
      name: form.name.trim(),
      role: form.role.trim(),
      group: form.group,
      department: form.department.trim() || undefined,
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      socials: parseSocials(form.socials),
    };
    setSaving(true);
    const res = editingId
      ? await updateContact(editingId, payload)
      : await createContact(payload);
    setSaving(false);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    showToast(editingId ? "Contact updated." : "Contact added.", "success");
    resetForm();
    reload();
  }

  async function remove(c: Contact) {
    if (!window.confirm(`Delete contact "${c.name}"?`)) return;
    setBusy(`delete:${c.id}`);
    setError("");
    const res = await deleteContact(c.id);
    setBusy(null);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    if (editingId === c.id) resetForm();
    showToast("Contact deleted.", "success");
    reload();
  }

  async function assignGroup(c: Contact, group: ContactGroup) {
    if (group === c.group) return;
    setBusy(`group:${c.id}`);
    setError("");
    const maxOrder = contacts
      .filter((x) => x.group === group)
      .reduce((m, x) => Math.max(m, x.order ?? 0), 0);
    const res = await updateContact(c.id, { group, order: maxOrder + 1 });
    setBusy(null);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    showToast(`Moved ${c.name} to ${groupLabel(group)}.`, "success");
    reload();
  }

  async function move(c: Contact, direction: -1 | 1) {
    const groupItems = sortContactsClient(contacts).filter((x) => x.group === c.group);
    const idx = groupItems.findIndex((x) => x.id === c.id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= groupItems.length) return;
    const next = [...groupItems];
    [next[idx], next[target]] = [next[target], next[idx]];
    setBusy(`move:${c.id}`);
    setError("");
    for (let i = 0; i < next.length; i += 1) {
      const desired = i + 1;
      if ((next[i].order ?? 0) !== desired) {
        const res = await updateContact(next[i].id, { order: desired });
        if (res.error) {
          setBusy(null);
          setError(res.error.message);
          showToast(res.error.message, "error");
          reload();
          return;
        }
      }
    }
    setBusy(null);
    showToast("Contact order updated.", "success");
    reload();
  }

  const sorted = sortContactsClient(contacts);

  return (
    <AdminGuard section="contacts">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Manage Contacts</h1>
          <Link href="/contacts" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            View public page
          </Link>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          Manage IEDC contacts in four groups: Faculty Coordinators, Student Leads, Team/Core, and
          General. Order controls the position inside each group.
        </p>

        {error ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p>
          </div>
        ) : null}

        <section className="card" style={{ padding: 16 }} aria-labelledby="contact-form-title">
          <h2 id="contact-form-title" style={{ margin: "0 0 10px", fontSize: 18 }}>
            {editingId ? "Edit contact" : "Add contact"}
          </h2>
          <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
              <label className="field-label">
                <span>Name</span>
                <input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} required maxLength={100} />
              </label>
              <label className="field-label">
                <span>Role / title</span>
                <input className="input" value={form.role} onChange={(e) => set("role", e.target.value)} required maxLength={100} placeholder="e.g. Faculty Coordinator" />
              </label>
              <label className="field-label">
                <span>Group</span>
                <select className="select" value={form.group} onChange={(e) => set("group", e.target.value as ContactGroup)}>
                  {GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </label>
              <label className="field-label">
                <span>Department (optional)</span>
                <input className="input" value={form.department} onChange={(e) => set("department", e.target.value)} maxLength={120} />
              </label>
              <label className="field-label">
                <span>Phone (optional)</span>
                <input className="input" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={20} placeholder="+91 90000 00000" />
              </label>
              <label className="field-label">
                <span>Email (optional)</span>
                <input className="input" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={160} />
              </label>
            </div>
            <label className="field-label">
              <span>Social links (optional)</span>
              <textarea
                className="textarea"
                value={form.socials}
                onChange={(e) => set("socials", e.target.value)}
                rows={3}
                placeholder={"One per line: Label | https://url\nInstagram | https://instagram.com/..."}
              />
              <span className="field-hint">Format: Label | https://... (one per line, up to 10).</span>
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Save changes" : "Add contact"}
              </button>
              {editingId ? (
                <button type="button" className="btn btn-ghost" disabled={saving} onClick={resetForm}>
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>
        </section>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading contacts...</p>
          </div>
        ) : sorted.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No contacts yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Add a contact using the form above.
            </p>
          </div>
        ) : (
          GROUPS.map((group) => {
            const items = sorted.filter((c) => c.group === group.value);
            return (
              <section key={group.value} aria-labelledby={`group-${group.value}`} style={{ display: "grid", gap: 8 }}>
                <h2 id={`group-${group.value}`} style={{ margin: 0, fontSize: 17 }}>
                  {group.label} ({items.length})
                </h2>
                {items.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: 13 }}>No contacts in this group yet.</p>
                ) : (
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                    {items.map((c, i) => (
                      <li key={c.id} className="card" style={{ padding: 14 }}>
                        <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                          <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                            <div style={{ fontWeight: 700 }}>{c.name}</div>
                            <div className="muted" style={{ fontSize: 13 }}>{c.role}{c.department ? ` · ${c.department}` : ""}</div>
                            <div className="muted" style={{ fontSize: 12, marginTop: 4, overflowWrap: "anywhere" }}>
                              {c.phone ? `Phone: ${c.phone}` : null}
                              {c.phone && c.email ? " · " : null}
                              {c.email ? `Email: ${c.email}` : null}
                            </div>
                            {c.socials && c.socials.length > 0 ? (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                                {c.socials.map((s, si) => (
                                  <span key={`${s.url}-${si}`} className="pill">{s.label}</span>
                                ))}
                              </div>
                            ) : null}
                          </div>
                          <div style={{ display: "grid", gap: 8, minWidth: 220 }}>
                            <label className="field-label">
                              <span className="sr-only">Group for {c.name}</span>
                              <select
                                className="select"
                                value={c.group}
                                disabled={busy !== null}
                                onChange={(e) => void assignGroup(c, e.target.value as ContactGroup)}
                                aria-label={`Group for ${c.name}`}
                                style={{ minHeight: 38, padding: "6px 10px", fontSize: 13 }}
                              >
                                {GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                              </select>
                            </label>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                className="btn"
                                disabled={busy !== null || i === 0}
                                onClick={() => void move(c, -1)}
                                style={{ minHeight: 36, padding: "4px 10px", fontSize: 12 }}
                                aria-label={`Move ${c.name} up in ${group.label}`}
                              >
                                ↑ Up
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={busy !== null || i === items.length - 1}
                                onClick={() => void move(c, 1)}
                                style={{ minHeight: 36, padding: "4px 10px", fontSize: 12 }}
                                aria-label={`Move ${c.name} down in ${group.label}`}
                              >
                                ↓ Down
                              </button>
                              <button
                                type="button"
                                className="btn"
                                disabled={busy !== null}
                                onClick={() => startEdit(c)}
                                style={{ minHeight: 36, padding: "4px 10px", fontSize: 12 }}
                                aria-label={`Edit ${c.name}`}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger"
                                disabled={busy !== null}
                                onClick={() => void remove(c)}
                                style={{ minHeight: 36, padding: "4px 10px", fontSize: 12 }}
                                aria-label={`Delete ${c.name}`}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })
        )}
      </div>
    </AdminGuard>
  );
}
