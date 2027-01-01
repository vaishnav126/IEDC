"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminGuard } from "../AdminGuard";
import { listAdminCertificates, revokeCertificate } from "../../../lib/api";
import { formatDateTime } from "../../../lib/utils";
import { useToast } from "../../../components/ui/ToastProvider";
import type { Certificate } from "../../../lib/types";

export default function AdminCertificatesOverviewPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await listAdminCertificates();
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

  async function revoke(c: Certificate) {
    if (!window.confirm(`Revoke ${c.studentName}'s certificate for "${c.eventTitle}"?`)) return;
    setBusyId(c.id);
    const res = await revokeCertificate(c.id);
    setBusyId(null);
    if (res.error) {
      showToast(res.error.message, "error");
      setError(res.error.message);
      return;
    }
    showToast("Certificate revoked.", "success");
    setItems((prev) => prev.filter((x) => x.id !== c.id));
  }

  const q = query.trim().toLowerCase();
  const filtered = items.filter((c) => {
    if (!q) return true;
    return `${c.studentName} ${c.eventTitle} ${c.id} ${c.status}`.toLowerCase().includes(q);
  });

  return (
    <AdminGuard section="certificates">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Certificates Overview</h1>
          <Link href="/admin/events" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Events
          </Link>
          <Link href="/admin" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to admin
          </Link>
        </div>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          Every issued certificate. Issue or re-issue certificates from an event&apos;s Certificates
          page.
        </p>

        {error ? (
          <div className="card" role="alert" style={{ padding: 14, borderColor: "var(--danger)" }}>
            <p style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p>
          </div>
        ) : null}

        <section className="card" style={{ padding: 16 }}>
          <label className="field-label">
            <span>Search certificates</span>
            <input
              className="input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Student, event, certificate id"
            />
          </label>
        </section>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading certificates...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No certificates issued yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Open an event&apos;s Certificates page to issue certificates to attended students.
            </p>
            <div style={{ marginTop: 12, display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/admin/events" className="btn btn-primary">Go to events</Link>
              <button type="button" className="btn" onClick={retry}>Refresh</button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No matching certificates</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Try a different search.</p>
          </div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {filtered.map((c) => (
              <li key={c.id} className="card" style={{ padding: 14 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{c.eventTitle}</div>
                    <div style={{ marginTop: 4, fontSize: 14 }}>{c.studentName}</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {c.issuedAt ? `Issued ${formatDateTime(c.issuedAt)}` : "Issue date pending"} · ID{" "}
                      <span style={{ overflowWrap: "anywhere" }}>{c.id}</span>
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <span className={`status-pill ${c.status === "available" ? "status-open" : c.status === "processing" ? "status-warn" : "status-closed"}`}>
                        {c.status}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {c.certificateUrl || c.id ? (
                      <a
                        className="btn"
                        href={c.certificateUrl || `/certificates/${encodeURIComponent(c.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ minHeight: 38, padding: "8px 12px" }}
                      >
                        View
                      </a>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={busyId === c.id}
                      onClick={() => void revoke(c)}
                      style={{ minHeight: 38, padding: "8px 12px" }}
                    >
                      {busyId === c.id ? "Revoking..." : "Revoke"}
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
