"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { useParams } from "next/navigation";
import { AdminGuard } from "../../../AdminGuard";
import {
  getAdminEventCertificates,
  issueCertificates,
  revokeCertificate,
  type AdminCertificateCandidate,
  type AdminEventCertificatesResponse,
} from "../../../../../lib/api";
import { formatDateTime } from "../../../../../lib/utils";
import { useToast } from "../../../../../components/ui/ToastProvider";

const REG_STATUS_LABELS: Record<string, string> = {
  registered: "Registered",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  pending_payment: "Payment pending",
};

const ATTENDANCE_LABELS: Record<string, string> = {
  pending: "Pending",
  present: "Present",
  absent: "Absent",
};

function certTone(status: string) {
  return status === "available" ? "status-open" : status === "processing" ? "status-warn" : "status-closed";
}

export default function AdminEventCertificatesPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { showToast } = useToast();
  const [data, setData] = useState<AdminEventCertificatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const res = await getAdminEventCertificates(id);
      if (!active) return;
      if (res.error) {
        setError(res.error.message);
        setData(null);
      } else {
        setError("");
        setData(res.data);
        setSelected(new Set());
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  function retry() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  function reload() {
    setReloadKey((k) => k + 1);
  }

  function toggle(regId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(regId)) next.delete(regId);
      else next.add(regId);
      return next;
    });
  }

  const registrations = data?.registrations ?? [];
  const eligible = registrations.filter((r) => r.certificateState === "eligible");
  const certificates = data?.certificates ?? [];

  function selectAllEligible() {
    setSelected(new Set(eligible.map((r) => r.id)));
  }

  async function issue(body: { registrationIds?: string[]; allAttended?: boolean }) {
    setError("");
    setBusy("issue");
    const res = await issueCertificates(id, body);
    setBusy(null);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      reload();
      return;
    }
    const { issued, skipped } = res.data;
    if (issued.length > 0) {
      showToast(
        `Issued ${issued.length} certificate${issued.length === 1 ? "" : "s"}.` +
          (skipped.length ? ` Skipped ${skipped.length}.` : ""),
        "success",
      );
    } else {
      const reason = skipped[0]?.reason || "No eligible attendees were selected.";
      showToast(`No certificates issued. ${reason}`, "error");
    }
    reload();
  }

  async function revoke(certId: string, label: string) {
    if (!window.confirm(`Revoke the certificate for ${label}? The student will no longer see it.`)) return;
    setError("");
    setBusy(`revoke:${certId}`);
    const res = await revokeCertificate(certId);
    setBusy(null);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      return;
    }
    showToast("Certificate revoked. You can re-issue it if the student is still eligible.", "success");
    reload();
  }

  async function reissue(certId: string, regId: string, label: string) {
    if (!window.confirm(`Revoke the current certificate and issue a new one for ${label}?`)) return;
    setError("");
    setBusy(`reissue:${certId}`);
    const rev = await revokeCertificate(certId);
    if (rev.error) {
      setBusy(null);
      setError(rev.error.message);
      showToast(rev.error.message, "error");
      return;
    }
    const iss = await issueCertificates(id, { registrationIds: [regId] });
    setBusy(null);
    if (iss.error) {
      setError(iss.error.message);
      showToast(iss.error.message, "error");
      reload();
      return;
    }
    const issuedCount = iss.data.issued.length;
    if (issuedCount > 0) {
      showToast(`Re-issued certificate for ${label}.`, "success");
    } else {
      showToast("Certificate was revoked, but re-issue was skipped. Check eligibility and issue again.", "error");
    }
    reload();
  }

  function candidateFor(certStudentId: string): AdminCertificateCandidate | undefined {
    return registrations.find(
      (r) => r.studentId === certStudentId && r.certificateState === "issued",
    );
  }

  return (
    <AdminGuard section="certificates">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Event Certificates</h1>
          <Link href={`/admin/events/${encodeURIComponent(id)}/registrations`} className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Registrations
          </Link>
          <Link href={`/admin/events/${encodeURIComponent(id)}/attendance`} className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Attendance
          </Link>
          <Link href="/admin/events" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to events
          </Link>
        </div>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading certificates...</p>
          </div>
        ) : error && !data ? (
          <div className="card" style={{ padding: 20 }} role="alert">
            <p style={{ margin: "0 0 6px", color: "var(--danger)", fontWeight: 600 }}>Could not load certificates</p>
            <p className="muted" style={{ margin: "0 0 12px" }}>{error}</p>
            <button type="button" className="btn btn-primary" onClick={retry}>Try again</button>
          </div>
        ) : !data ? null : (
          <>
            <section className="card" style={{ padding: 16 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>{data.event.title}</h2>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                {formatDateTime(data.event.date)} · {data.event.venue}
              </p>
              <p className="muted" style={{ margin: "8px 0 0", fontSize: 13 }}>
                Only confirmed registrants marked <strong>Present</strong> are eligible. Certificates
                can be issued to all attended students or to selected attendees.
              </p>
            </section>

            {error ? (
              <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p>
            ) : null}

            <section className="card" style={{ padding: 16 }}>
              <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Issue certificates</h2>
              <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>
                {eligible.length} eligible attendee{eligible.length === 1 ? "" : "s"} ready for a
                certificate. {selected.size} selected.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary" disabled={busy !== null || eligible.length === 0} onClick={() => void issue({ allAttended: true })}>
                  {busy === "issue" ? "Issuing..." : "Issue to all attended"}
                </button>
                <button type="button" className="btn" disabled={busy !== null || selected.size === 0} onClick={() => void issue({ registrationIds: Array.from(selected) })}>
                  Issue selected ({selected.size})
                </button>
                <button type="button" className="btn btn-ghost" disabled={busy !== null || eligible.length === 0} onClick={selectAllEligible}>
                  Select all eligible
                </button>
                <button type="button" className="btn btn-ghost" disabled={selected.size === 0 || busy !== null} onClick={() => setSelected(new Set())}>
                  Clear selection
                </button>
              </div>
            </section>

            <section className="card" style={{ padding: 16 }}>
              <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>
                Registered students & eligibility ({registrations.length})
              </h2>
              {registrations.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>No registrations for this event.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", minWidth: 720, borderCollapse: "collapse", fontSize: 13 }}>
                    <caption className="sr-only">Registration certificate eligibility</caption>
                    <thead>
                      <tr>
                        {["", "Name", "Registration", "Attendance", "Certificate status", "Action"].map((h, i) => (
                          <th
                            key={i}
                            scope="col"
                            style={{
                              textAlign: "left",
                              padding: "8px 10px",
                              borderBottom: "1px solid var(--border)",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {h || <span className="sr-only">Select</span>}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {registrations.map((r) => {
                        const isEligible = r.certificateState === "eligible";
                        return (
                          <tr key={r.id}>
                            <td style={cell}>
                              {isEligible ? (
                                <input
                                  type="checkbox"
                                  checked={selected.has(r.id)}
                                  onChange={() => toggle(r.id)}
                                  aria-label={`Select ${r.name} for certificate`}
                                  style={{ width: 18, height: 18 }}
                                />
                              ) : null}
                            </td>
                            <td style={cell}>
                              <div style={{ fontWeight: 600 }}>{r.name}</div>
                              <div className="muted" style={{ fontSize: 12 }}>{r.email}</div>
                            </td>
                            <td style={cell}>
                              <span className={`status-pill ${r.status === "cancelled" ? "status-closed" : r.status === "pending_payment" ? "status-warn" : "status-open"}`}>
                                {REG_STATUS_LABELS[r.status] || r.status}
                              </span>
                            </td>
                            <td style={cell}>{ATTENDANCE_LABELS[r.attendance] || r.attendance}</td>
                            <td style={cell}>
                              {r.certificateState === "eligible" ? (
                                <span className="status-pill status-open">Eligible</span>
                              ) : r.certificateState === "issued" ? (
                                <span className="status-pill status-open">Issued</span>
                              ) : (
                                <span className="status-pill status-neutral">Not eligible</span>
                              )}
                              {r.eligibilityReason ? (
                                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{r.eligibilityReason}</div>
                              ) : null}
                            </td>
                            <td style={cell}>
                              {r.certificateId && r.certificateState === "issued" ? (
                                <a
                                  className="accent-link"
                                  href={`/certificates/${encodeURIComponent(r.certificateId)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ textDecoration: "underline", fontSize: 13 }}
                                >
                                  View certificate
                                </a>
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card" style={{ padding: 16 }}>
              <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>
                Issued certificates ({certificates.length})
              </h2>
              {certificates.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>No certificates issued for this event yet.</p>
              ) : (
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                  {certificates.map((c) => {
                    const candidate = candidateFor(c.studentId);
                    const working = busy === `revoke:${c.id}` || busy === `reissue:${c.id}`;
                    return (
                      <li
                        key={c.id}
                        className="card"
                        style={{ padding: 12, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}
                      >
                        <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                          <div style={{ fontWeight: 600 }}>{c.studentName}</div>
                          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                            {c.issuedAt ? `Issued ${formatDateTime(c.issuedAt)}` : "Issue date pending"}
                          </div>
                          <div style={{ marginTop: 4 }}>
                            <span className={`status-pill ${certTone(c.status)}`}>{c.status}</span>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <a
                            className="btn"
                            href={`/certificates/${encodeURIComponent(c.id)}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ minHeight: 38, padding: "8px 12px" }}
                          >
                            View
                          </a>
                          {candidate ? (
                            <button
                              type="button"
                              className="btn"
                              disabled={busy !== null}
                              onClick={() => void reissue(c.id, candidate.id, c.studentName)}
                              style={{ minHeight: 38, padding: "8px 12px" }}
                              title="Revoke and issue a fresh certificate"
                            >
                              {working ? "Working..." : "Re-issue"}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={busy !== null}
                            onClick={() => void revoke(c.id, c.studentName)}
                            style={{ minHeight: 38, padding: "8px 12px" }}
                          >
                            {busy === `revoke:${c.id}` ? "Revoking..." : "Revoke"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </AdminGuard>
  );
}

const cell: CSSProperties = { padding: "8px 10px", borderBottom: "1px solid var(--border)", verticalAlign: "top" };
