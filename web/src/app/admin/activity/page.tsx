"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminGuard } from "../AdminGuard";
import { listAuditEntries } from "../../../lib/api";
import { formatDateTime } from "../../../lib/utils";
import type { AuditEntry } from "../../../lib/types";

const AUDIT_TYPES = [
  "notice",
  "event",
  "registration",
  "attendance",
  "certificate",
  "contact",
  "btech",
  "user",
  "idea",
  "game",
  "important_notice",
  "quote",
  "account",
] as const;

function typeLabel(type: string) {
  return type.replace(/_/g, " ");
}

export default function AdminActivityPage() {
  const [type, setType] = useState("all");
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await listAuditEntries({
        type: type === "all" ? undefined : type,
        limit: 200,
      });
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
  }, [type, reloadKey]);

  function changeType(next: string) {
    setLoading(true);
    setError("");
    setType(next);
  }

  function refresh() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  return (
    <AdminGuard section="activity_log">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Activity Log</h1>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          Audit trail of admin actions, newest first. Stored in memory for now and cleared on
          server restart.
        </p>

        <section className="card" style={{ padding: 16 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
            <label className="field-label" style={{ flex: "1 1 200px" }}>
              <span>Filter by type</span>
              <select className="select" value={type} onChange={(e) => changeType(e.target.value)}>
                <option value="all">All types</option>
                {AUDIT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {typeLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn" onClick={refresh}>Refresh</button>
          </div>
        </section>

        {error ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: "0 0 8px", color: "var(--danger)", fontSize: 14 }}>{error}</p>
            <button type="button" className="btn btn-primary" onClick={refresh}>Try again</button>
          </div>
        ) : null}

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading activity...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No activity yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              {type === "all"
                ? "Admin actions such as publishing notices, updating events, or changing posts will appear here."
                : "No entries match this filter."}
            </p>
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {items.map((entry) => (
              <li key={entry.id} className="card" style={{ padding: 14 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span className="pill" style={{ textTransform: "capitalize" }}>{typeLabel(entry.type)}</span>
                  <span className="muted" style={{ fontSize: 12 }}>{entry.action}</span>
                  <span className="muted" style={{ fontSize: 12, marginLeft: "auto" }}>
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>
                <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.6 }}>{entry.summary}</p>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                  By {entry.actorName || entry.actorId || "System"}
                  {entry.targetId ? ` · target ${entry.targetId}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminGuard>
  );
}
