"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Idea, IdeaStatus } from "../../lib/types";
import { formatDateTime } from "../../lib/utils";
import { useToast } from "../../components/ui/ToastProvider";
import { createIdea, listMyIdeas } from "../../lib/api";

const STATUS_LABEL: Record<IdeaStatus, string> = {
  new: "New",
  reviewing: "Reviewing",
  accepted: "Accepted",
  declined: "Declined",
};

const STATUS_HELP: Record<IdeaStatus, string> = {
  new: "Submitted — waiting for the IEDC team to review it.",
  reviewing: "The IEDC team is reviewing your idea.",
  accepted: "Accepted! The IEDC team will reach out with next steps.",
  declined: "Not accepted this time. Check any note from the team below.",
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

  const loadMine = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await listMyIdeas();
    if (res.error) {
      if (res.error.status === 401) {
        setAuthNeeded(true);
        setMine([]);
      } else {
        setError(res.error.message || "Could not load your ideas.");
      }
      setLoading(false);
      return;
    }
    setAuthNeeded(false);
    setMine(Array.isArray(res.data) ? res.data : []);
    setLoading(false);
  }, []);

  useEffect(() => { void loadMine(); }, [loadMine]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const t = title.trim();
    const d = description.trim();
    if (t.length < 3) { showToast("Please add a short title (min 3 characters).", "error"); return; }
    if (d.length < 10) { showToast("Please describe your idea (min 10 characters).", "error"); return; }

    setSubmitting(true);
    const res = await createIdea({ title: t, description: d });
    if (res.error) {
      if (res.error.status === 401) {
        setAuthNeeded(true);
        showToast("Please sign in to submit an idea.", "error");
      } else {
        showToast(res.error.message || "Could not submit idea.", "error");
      }
      setSubmitting(false);
      return;
    }
    setMine((prev) => [res.data, ...prev]);
    setTitle("");
    setDescription("");
    showToast("Idea submitted. Thank you!", "success");
    setSubmitting(false);
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>IEDC IDEA BIN</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Idea Bin</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Share an idea with the IEDC team. Keep it short and clear — you can track its status and any review notes here.
        </p>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Submit an idea</h2>
        <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Title and description are enough to get started.</p>

        {authNeeded ? (
          <div style={{ marginTop: 14, padding: 14, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-soft)" }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Sign in to submit and track ideas</p>
            <p className="muted" style={{ margin: "6px 0 10px", fontSize: 13 }}>You can still draft your idea, but sign-in is required to submit.</p>
            <Link className="btn btn-primary" href="/login?next=%2Fideas">Sign in</Link>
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
          <p className="muted" style={{ marginTop: 14, marginBottom: 0 }}>Loading…</p>
        ) : authNeeded ? (
          <div style={{ marginTop: 14, padding: "18px 4px", textAlign: "center", border: "1px dashed var(--border)", borderRadius: 12, background: "var(--bg-soft)" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>Sign in to see your ideas</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Your submissions and their review status will appear here.</p>
          </div>
        ) : error ? (
          <div role="alert" style={{ marginTop: 14 }}>
            <p style={{ margin: "0 0 10px", color: "var(--danger)", fontSize: 14 }}>{error}</p>
            <button type="button" className="btn btn-primary" onClick={() => void loadMine()}>Try again</button>
          </div>
        ) : mine.length === 0 ? (
          <div style={{ marginTop: 14, padding: "18px 4px", textAlign: "center", border: "1px dashed var(--border)", borderRadius: 12, background: "var(--bg-soft)" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No ideas yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Your submitted ideas will appear here with their status and review notes.</p>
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
                <p className="muted" style={{ margin: "10px 0 0", fontSize: 13, lineHeight: 1.5 }}>
                  {STATUS_HELP[idea.status]}
                </p>
                {idea.reviewNote ? (
                  <div style={{ marginTop: 10, padding: 10, borderRadius: 10, border: "1px solid color-mix(in srgb, var(--accent) 25%, var(--border))", background: "var(--surface)" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--accent)" }}>
                      Note from IEDC team
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{idea.reviewNote}</p>
                  </div>
                ) : null}
                <div className="muted" style={{ marginTop: 10, fontSize: 12 }}>
                  Submitted {formatDateTime(idea.createdAt)}
                  {idea.updatedAt && idea.updatedAt !== idea.createdAt ? ` · Updated ${formatDateTime(idea.updatedAt)}` : ""}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
