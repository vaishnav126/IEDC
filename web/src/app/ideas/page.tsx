"use client";

import { useEffect, useState } from "react";
import type { Idea, IdeaStatus } from "../../lib/types";
import { formatDateTime } from "../../lib/utils";
import { useToast } from "../../components/ui/ToastProvider";

const STATUS_LABEL: Record<IdeaStatus, string> = {
  new: "New",
  reviewing: "Reviewing",
  accepted: "Accepted",
  declined: "Declined",
};

function statusTone(status: IdeaStatus) {
  switch (status) {
    case "accepted": return "status-open";
    case "declined": return "status-closed";
    case "reviewing": return "status-warn";
    default: return "status-neutral";
  }
}

export default function IdeasPage() {
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mine, setMine] = useState<Idea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [authNeeded, setAuthNeeded] = useState(false);

  async function loadMine() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ideas/mine", { cache: "no-store" });
      if (res.status === 401) {
        setAuthNeeded(true);
        setMine([]);
        return;
      }
      const json = (await res.json().catch(() => ({}))) as { data?: Idea[]; error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message || "Could not load your ideas.");
      setAuthNeeded(false);
      setMine(Array.isArray(json.data) ? json.data : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your ideas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadMine(); }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const t = title.trim();
    const d = description.trim();
    if (t.length < 3) { showToast("Please add a short title (min 3 characters).", "error"); return; }
    if (d.length < 10) { showToast("Please describe your idea (min 10 characters).", "error"); return; }

    setSubmitting(true);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: t, description: d }),
      });
      const json = (await res.json().catch(() => ({}))) as { data?: Idea; error?: { message?: string } };
      if (res.status === 401) {
        setAuthNeeded(true);
        showToast("Please sign in to submit an idea.", "error");
        return;
      }
      if (!res.ok || !json.data) {
        showToast(json.error?.message || "Could not submit idea.", "error");
        return;
      }
      setMine((prev) => [json.data as Idea, ...prev]);
      setTitle("");
      setDescription("");
      showToast("Idea submitted. Thank you!", "success");
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>IEDC IDEA BIN</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Idea Bin</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Share an idea with the IEDC team. Keep it short and clear — you can track its status here.
        </p>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Submit an idea</h2>
        <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Title and description are enough to get started.</p>

        {authNeeded ? (
          <div style={{ marginTop: 14, padding: 14, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-soft)" }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Sign in to submit and track ideas</p>
            <p className="muted" style={{ margin: "6px 0 10px", fontSize: 13 }}>You can still draft your idea, but sign-in is required to submit.</p>
            <a className="btn btn-primary" href="/profile?next=%2Fideas">Sign in</a>
          </div>
        ) : null}

        <form onSubmit={onSubmit} style={{ marginTop: 14, display: "grid", gap: 12 }}>
          <label className="field-label">
            <span>Title</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Campus waste-to-compost system" maxLength={160} />
          </label>
          <label className="field-label">
            <span>Description</span>
            <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What problem does it solve? Who is it for? Any rough plan?" maxLength={5000} />
            <span className="field-hint">{description.trim().length}/5000</span>
          </label>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit idea"}
            </button>
            <span className="muted" style={{ fontSize: 12 }}>Submissions go to the IEDC team for review.</span>
          </div>
        </form>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Your submissions</h2>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Track the status of ideas you&apos;ve shared.</p>
          </div>
          <button type="button" className="btn" onClick={() => void loadMine()} disabled={loading} style={{ minHeight: 38, padding: "8px 12px" }}>
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="muted" style={{ marginTop: 14 }}>Loading…</p>
        ) : error ? (
          <div style={{ marginTop: 14 }}>
            <p style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p>
          </div>
        ) : mine.length === 0 ? (
          <div style={{ marginTop: 14, padding: "18px 4px", textAlign: "center", border: "1px dashed var(--border)", borderRadius: 12, background: "var(--bg-soft)" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No ideas yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Your submitted ideas will appear here with their status.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
            {mine.map((idea) => (
              <article key={idea.id} style={{ padding: 14, border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-soft)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                    <div style={{ fontWeight: 600, lineHeight: 1.35 }}>{idea.title}</div>
                    <p className="muted" style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{idea.description}</p>
                  </div>
                  <span className={`status-pill ${statusTone(idea.status)}`}>{STATUS_LABEL[idea.status]}</span>
                </div>
                <div className="muted" style={{ marginTop: 10, fontSize: 12 }}>
                  Submitted {formatDateTime(idea.createdAt)}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
