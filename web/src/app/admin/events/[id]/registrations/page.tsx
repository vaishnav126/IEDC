"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { useParams } from "next/navigation";
import { AdminGuard } from "../../../AdminGuard";
import {
  getAdminEventRegistrations,
  type AdminRegistrationsResponse,
} from "../../../../../lib/api";
import { toCsvWithBom } from "../../../../../lib/csv";
import { formatDateTime } from "../../../../../lib/utils";
import { useToast } from "../../../../../components/ui/ToastProvider";
import type { RegistrationStatus } from "../../../../../lib/types";

const STATUS_LABELS: Record<string, string> = {
  registered: "Registered",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  pending_payment: "Payment pending",
};

function statusClass(status: RegistrationStatus | string) {
  if (status === "cancelled") return "status-closed";
  if (status === "pending_payment") return "status-warn";
  return "status-open";
}

export default function AdminEventRegistrationsPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { showToast } = useToast();
  const [data, setData] = useState<AdminRegistrationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const res = await getAdminEventRegistrations(id);
      if (!active) return;
      if (res.error) {
        setError(res.error.message);
        setData(null);
      } else {
        setError("");
        setData(res.data);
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

  const registrations = data?.registrations ?? [];
  const q = query.trim().toLowerCase();
  const filtered = registrations.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (!q) return true;
    return `${r.name} ${r.email} ${r.phone} ${r.college || ""} ${r.semester || ""} ${r.rollNo || ""}`
      .toLowerCase()
      .includes(q);
  });

  function exportCsv() {
    const headers = ["Name", "Email", "Phone", "College", "Semester", "Status", "Registered at"];
    const rows = filtered.map((r) => [
      r.name,
      r.email,
      r.phone,
      r.college || "",
      r.semester || "",
      STATUS_LABELS[r.status] || r.status,
      r.registeredAt,
    ]);
    // UTF-8 BOM is added ONLY for CSV exports so spreadsheet apps detect UTF-8 correctly.
    const csv = toCsvWithBom(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `event-${id || "registrations"}-registrations.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${filtered.length} registration${filtered.length === 1 ? "" : "s"} to CSV.`, "success");
  }

  return (
    <AdminGuard section="registrations">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Registrations</h1>
          <Link href="/admin/events" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to events
          </Link>
        </div>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading registrations...</p>
          </div>
        ) : error ? (
          <div className="card" style={{ padding: 20 }} role="alert">
            <p style={{ margin: "0 0 6px", color: "var(--danger)", fontWeight: 600 }}>
              Could not load registrations
            </p>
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
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                <Link href={`/admin/events/${encodeURIComponent(id)}/attendance`} className="btn" style={{ minHeight: 38, padding: "8px 12px" }}>
                  Attendance
                </Link>
                <Link href={`/admin/events/${encodeURIComponent(id)}/certificates`} className="btn" style={{ minHeight: 38, padding: "8px 12px" }}>
                  Certificates
                </Link>
              </div>
            </section>

            <section
              aria-label="Registration summary"
              style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}
            >
              <SummaryTile label="Confirmed" value={data.summary.confirmed} />
              <SummaryTile label="Cancelled" value={data.summary.cancelled} />
              <SummaryTile label="Payment pending" value={data.summary.pendingPayment} />
              <SummaryTile
                label="Capacity left"
                value={data.summary.capacityLeft === null ? "No limit" : data.summary.capacityLeft}
              />
            </section>

            <section className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
                <label className="field-label" style={{ flex: "1 1 220px" }}>
                  <span>Search registrations</span>
                  <input
                    className="input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Name, email, phone, college, semester"
                  />
                </label>
                <label className="field-label" style={{ minWidth: 180 }}>
                  <span>Status</span>
                  <select
                    className="select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="registered">Registered (legacy)</option>
                    <option value="pending_payment">Payment pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={exportCsv}
                  disabled={filtered.length === 0}
                >
                  Export CSV
                </button>
              </div>
              <p className="muted" style={{ margin: "10px 0 0", fontSize: 12 }}>
                Showing {filtered.length} of {registrations.length} registrations. CSV contains the
                currently filtered rows.
              </p>
            </section>

            {registrations.length === 0 ? (
              <div className="card" style={{ padding: 24, textAlign: "center" }}>
                <p style={{ margin: 0, fontWeight: 600 }}>No registrations yet</p>
                <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
                  Registrations will appear here when students sign up for this event.
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="card" style={{ padding: 24, textAlign: "center" }}>
                <p style={{ margin: 0, fontWeight: 600 }}>No matching registrations</p>
                <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
                  Try a different search or status filter.
                </p>
              </div>
            ) : (
              <section className="card" style={{ padding: 0, overflowX: "auto" }} aria-label="Registrations table">
                <table style={{ width: "100%", minWidth: 760, borderCollapse: "collapse", fontSize: 13 }}>
                  <caption className="sr-only">
                    Registrations for {data.event.title}
                  </caption>
                  <thead>
                    <tr>
                      {["Name", "Email", "Phone", "College", "Semester", "Status", "Registered at"].map((h) => (
                        <th
                          key={h}
                          scope="col"
                          style={{
                            textAlign: "left",
                            padding: "10px 12px",
                            borderBottom: "1px solid var(--border)",
                            whiteSpace: "nowrap",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <tr key={r.id}>
                        <td style={cellStyle}>{r.name}</td>
                        <td style={cellStyle}>{r.email}</td>
                        <td style={cellStyle}>{r.phone}</td>
                        <td style={cellStyle}>{r.college || "—"}</td>
                        <td style={cellStyle}>{r.semester || "—"}</td>
                        <td style={cellStyle}>
                          <span className={`status-pill ${statusClass(r.status)}`}>
                            {STATUS_LABELS[r.status] || r.status}
                          </span>
                        </td>
                        <td style={{ ...cellStyle, whiteSpace: "nowrap" }}>{formatDateTime(r.registeredAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}
      </div>
    </AdminGuard>
  );
}

const cellStyle: CSSProperties = {
  padding: "10px 12px",
  borderBottom: "1px solid var(--border)",
  verticalAlign: "top",
};

function SummaryTile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="muted" style={{ fontSize: 12 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{value}</div>
    </div>
  );
}
