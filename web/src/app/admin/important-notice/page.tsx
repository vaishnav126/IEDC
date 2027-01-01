"use client";

import { useEffect, useState } from "react";
import { AdminGuard } from "../AdminGuard";
import { useToast } from "../../../components/ui/ToastProvider";

type ImportantNotice = { id: string; message: string; linkUrl?: string; linkLabel?: string; active: boolean; startsAt?: string; expiresAt?: string; createdAt: string };

export default function AdminImportantNoticePage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<ImportantNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/important-notice", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setLoadError(json?.error?.message || "Could not load important notices.");
          setItems([]);
        } else {
          setLoadError("");
          setItems(Array.isArray(json.data) ? json.data : []);
        }
      } catch {
        if (active) setLoadError("Could not load important notices.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [reloadKey]);

  async function load() {
    const res = await fetch("/api/admin/important-notice", { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setLoadError("");
      setItems(Array.isArray(json.data) ? json.data : []);
    } else {
      setLoadError(json?.error?.message || "Could not load important notices.");
      setItems([]);
    }
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 3) { showToast("Message is too short.", "error"); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/important-notice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim(), linkUrl: linkUrl.trim() || undefined, linkLabel: linkLabel.trim() || undefined, active: true, expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { showToast(json?.error?.message || "Could not publish.", "error"); return; }
      showToast("Important notice published.", "success");
      setMessage(""); setLinkUrl(""); setLinkLabel(""); setExpiresAt("");
      void load();
    } finally { setSaving(false); }
  }

  async function deactivate(id: string) {
    const res = await fetch(`/api/admin/important-notice/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) { showToast("Notice turned off.", "success"); void load(); }
    else showToast("Could not turn off notice.", "error");
  }

  return (
    <AdminGuard section="important_notice">
      <h1 style={{ marginTop: 0 }}>Important Notice Banner</h1>
      <p className="muted">Shows at the top of Home when active. Expired notices stop showing automatically.</p>
      <p className="muted" style={{ marginTop: 0 }}>
        Looking for the Home daily quote?{" "}
        <a className="accent-link" href="/admin/quote" style={{ textDecoration: "underline" }}>
          Manage the Home quote override
        </a>
        .
      </p>
      <form onSubmit={publish} className="card" style={{ padding: 16, display: "grid", gap: 10 }}>
        <label className="field-label"><span>Message</span><textarea className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} placeholder="Short important message for students" /></label>
        <label className="field-label"><span>Link URL (optional)</span><input className="input" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="/events or https://..." /></label>
        <label className="field-label"><span>Link label (optional)</span><input className="input" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Read more" /></label>
        <label className="field-label"><span>Expiry (optional)</span><input className="input" type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label>
        <div><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Publishing..." : "Publish / Replace active notice"}</button></div>
      </form>

      <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
        {loading ? (
          <p className="muted">Loading important notices...</p>
        ) : loadError ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: "0 0 8px", color: "var(--danger)", fontSize: 14 }}>{loadError}</p>
            <button type="button" className="btn" onClick={() => { setLoading(true); setReloadKey((k) => k + 1); }}>
              Try again
            </button>
          </div>
        ) : null}
        {items.map((n) => (
          <div key={n.id} className="card" style={{ padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{n.message}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  {n.active ? "Active" : "Inactive"}{n.expiresAt ? ` · expires ${new Date(n.expiresAt).toLocaleString()}` : ""}
                </div>
              </div>
              {n.active ? <button className="btn" onClick={() => void deactivate(n.id)}>Turn off</button> : null}
            </div>
          </div>
        ))}
        {!loading && !loadError && items.length === 0 ? <p className="muted">No important notices yet.</p> : null}
      </div>
    </AdminGuard>
  );
}
