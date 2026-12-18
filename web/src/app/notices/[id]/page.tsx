"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getNotice } from "../../../lib/api";
import { formatDateTime } from "../../../lib/utils";
import type { Notice } from "../../../lib/types";

export default function NoticeDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const [notice, setNotice] = useState<Notice | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "not_found" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const res = await getNotice(id);
      if (!active) return;
      if (res.error) { setState(res.error.status === 404 ? "not_found" : "error"); setError(res.error.message); return; }
      setNotice(res.data || null);
      setState("ready");
    })();
    return () => { active = false; };
  }, [id]);

  if (state === "loading") return <div className="card" style={{ padding: 20 }}><p className="muted">Loading notice...</p></div>;
  if (state === "not_found") return <div className="card" style={{ padding: 20 }}><h1 style={{ marginTop: 0 }}>Notice not found</h1><p className="muted">This notice may have been removed.</p><Link href="/notices" className="btn btn-primary">Back to notices</Link></div>;
  if (state === "error" || !notice) return <div className="card" style={{ padding: 20 }}><h1 style={{ marginTop: 0 }}>Could not load notice</h1><p className="muted" style={{ color: "var(--danger)" }}>{error}</p><Link href="/notices" className="btn">Back</Link></div>;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
          {notice.pinned ? <span className="status-pill status-warn">Pinned</span> : null}
          {notice.category ? <span className="status-pill status-neutral">{notice.category}</span> : null}
        </div>
        <h1 style={{ margin: "0 0 8px", fontSize: 28, lineHeight: 1.25 }}>{notice.title}</h1>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>{formatDateTime(notice.createdAt || notice.date || "")}{notice.postedBy ? ` · ${notice.postedBy}` : ""}</p>
        <div style={{ marginTop: 16, fontSize: 15, lineHeight: 1.8, color: "var(--text)", whiteSpace: "pre-wrap" }}>{notice.body}</div>
        {notice.attachmentUrl ? (
          <p style={{ marginTop: 16 }}>
            <a className="btn" href={notice.attachmentUrl} target="_blank" rel="noreferrer">{notice.attachmentName || "Open attachment"}</a>
          </p>
        ) : null}
        <div style={{ marginTop: 16 }}><Link href="/notices" className="btn">Back to notices</Link></div>
      </section>
    </div>
  );
}