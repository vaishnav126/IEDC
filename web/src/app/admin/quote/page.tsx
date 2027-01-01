"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AdminGuard } from "../AdminGuard";
import {
  clearQuoteOverride,
  getAdminQuote,
  setQuoteOverride,
} from "../../../lib/api";
import { isQuoteOverrideActive } from "../../../lib/quote";
import type { QuoteOverride } from "../../../lib/types";
import { formatDateTime } from "../../../lib/utils";
import { useToast } from "../../../components/ui/ToastProvider";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function toIsoOrUndefined(localValue: string): string | undefined {
  if (!localValue) return undefined;
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

function describeWindow(override: QuoteOverride) {
  if (!override.startsAt && !override.endsAt) return "Always active";
  if (isQuoteOverrideActive(override)) return "Active now";
  const now = Date.now();
  if (override.startsAt && new Date(override.startsAt).getTime() > now) return "Scheduled (not started yet)";
  if (override.endsAt && new Date(override.endsAt).getTime() <= now) return "Expired";
  return "Inactive";
}

export default function AdminQuotePage() {
  const { showToast } = useToast();
  const [override, setOverride] = useState<QuoteOverride | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [text, setText] = useState("");
  const [attribution, setAttribution] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await getAdminQuote();
      if (!active) return;
      if (res.error) {
        setError(res.error.message);
        setOverride(null);
      } else {
        setError("");
        setOverride(res.data ?? null);
        if (res.data) {
          setText(res.data.text);
          setAttribution(res.data.attribution);
          setStartsAt(toLocalInput(res.data.startsAt));
          setEndsAt(toLocalInput(res.data.endsAt));
        }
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

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError("");
    if (text.trim().length < 3) {
      setError("Quote text must be at least 3 characters.");
      return;
    }
    if (!attribution.trim()) {
      setError("Attribution is required.");
      return;
    }
    const startsAtIso = toIsoOrUndefined(startsAt);
    const endsAtIso = toIsoOrUndefined(endsAt);
    if (startsAt && !startsAtIso) {
      setError("Start date/time is invalid.");
      return;
    }
    if (endsAt && !endsAtIso) {
      setError("End date/time is invalid.");
      return;
    }
    if (startsAtIso && endsAtIso && new Date(startsAtIso).getTime() >= new Date(endsAtIso).getTime()) {
      setError("End date/time must be after the start date/time.");
      return;
    }
    setSaving(true);
    const res = await setQuoteOverride({
      text: text.trim(),
      attribution: attribution.trim(),
      startsAt: startsAtIso,
      endsAt: endsAtIso,
    });
    setSaving(false);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    setOverride(res.data);
    showToast("Home quote override saved.", "success");
    setReloadKey((k) => k + 1);
  }

  async function clear() {
    if (!window.confirm("Remove the custom Home quote override and return to the daily quote rotation?")) return;
    setClearing(true);
    setError("");
    const res = await clearQuoteOverride();
    setClearing(false);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    showToast("Custom quote cleared. Home uses the daily quote rotation.", "success");
    setOverride(null);
    setText("");
    setAttribution("");
    setStartsAt("");
    setEndsAt("");
  }

  const activeNow = isQuoteOverrideActive(override);

  return (
    <AdminGuard section="quote">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Home Quote Override</h1>
          <Link href="/admin/important-notice" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Important Notice
          </Link>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          Set a custom quote for Home. When its optional start/end window includes the current time,
          it replaces the built-in daily quote rotation.
        </p>

        {error ? (
          <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p>
        ) : null}

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading quote override...</p>
          </div>
        ) : (
          <>
            <section className="card" style={{ padding: 16 }}>
              <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Current override</h2>
              {override ? (
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`status-pill ${activeNow ? "status-open" : "status-warn"}`}>
                      {describeWindow(override)}
                    </span>
                    <span className="muted" style={{ fontSize: 12 }}>
                      Updated {formatDateTime(override.updatedAt)}
                    </span>
                  </div>
                  <blockquote style={{ margin: "8px 0 0", paddingLeft: 12, borderLeft: "3px solid var(--accent)" }}>
                    <p style={{ margin: 0, fontStyle: "italic" }}>“{override.text}”</p>
                    <footer className="muted" style={{ fontSize: 13, marginTop: 4 }}>— {override.attribution}</footer>
                  </blockquote>
                  <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>
                    Window: {override.startsAt ? formatDateTime(override.startsAt) : "immediately"} →{" "}
                    {override.endsAt ? formatDateTime(override.endsAt) : "no end date"}
                  </p>
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn-danger" disabled={clearing} onClick={() => void clear()}>
                      {clearing ? "Clearing..." : "Clear override"}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="muted" style={{ margin: 0 }}>
                    No custom quote override. Home uses the built-in daily quote rotation.
                  </p>
                  <button type="button" className="btn" style={{ marginTop: 10 }} onClick={retry}>
                    Refresh
                  </button>
                </div>
              )}
            </section>

            <section className="card" style={{ padding: 16 }}>
              <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>
                {override ? "Edit override" : "Create override"}
              </h2>
              <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
                <label className="field-label">
                  <span>Quote text</span>
                  <textarea
                    className="textarea"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={300}
                    rows={3}
                    required
                    placeholder="Short quote shown on Home"
                  />
                </label>
                <label className="field-label">
                  <span>Attribution</span>
                  <input
                    className="input"
                    value={attribution}
                    onChange={(e) => setAttribution(e.target.value)}
                    maxLength={100}
                    required
                    placeholder="e.g. IEDC Team or a person's name"
                  />
                </label>
                <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                  <label className="field-label">
                    <span>Start (optional)</span>
                    <input
                      className="input"
                      type="datetime-local"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                    />
                    <span className="field-hint">Leave empty to start immediately.</span>
                  </label>
                  <label className="field-label">
                    <span>End (optional)</span>
                    <input
                      className="input"
                      type="datetime-local"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                    />
                    <span className="field-hint">Leave empty for no end date.</span>
                  </label>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? "Saving..." : "Save override"}
                  </button>
                  {override ? (
                    <button type="button" className="btn btn-ghost" disabled={clearing} onClick={() => void clear()}>
                      {clearing ? "Clearing..." : "Clear override"}
                    </button>
                  ) : null}
                </div>
              </form>
            </section>
          </>
        )}
      </div>
    </AdminGuard>
  );
}
