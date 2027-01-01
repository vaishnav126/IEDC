"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AdminGuard } from "../../../AdminGuard";
import {
  getAdminEventRegistrations,
  saveEventAttendance,
  type AdminRegistrationsResponse,
} from "../../../../../lib/api";
import { formatDateTime } from "../../../../../lib/utils";
import { useToast } from "../../../../../components/ui/ToastProvider";
import type { AttendanceStatus } from "../../../../../lib/types";

const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  pending: "Pending",
  present: "Present",
  absent: "Absent",
};

function isConfirmed(status: string) {
  return status === "confirmed" || status === "registered";
}

export default function AdminEventAttendancePage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { showToast } = useToast();
  const [data, setData] = useState<AdminRegistrationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<Record<string, AttendanceStatus>>({});
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);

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
        const nextSaved: Record<string, AttendanceStatus> = {};
        for (const r of res.data.registrations) {
          if (isConfirmed(r.status)) nextSaved[r.id] = r.attendance || "pending";
        }
        setSaved(nextSaved);
        setDraft(nextSaved);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const confirmed = (data?.registrations ?? []).filter((r) => isConfirmed(r.status));

  const q = query.trim().toLowerCase();
  const visible = confirmed.filter((r) => {
    if (!q) return true;
    return `${r.name} ${r.email} ${r.rollNo} ${r.department} ${r.semester || ""}`
      .toLowerCase()
      .includes(q);
  });

  const changedIds = confirmed
    .filter((r) => (draft[r.id] ?? "pending") !== (saved[r.id] ?? "pending"))
    .map((r) => r.id);
  const dirty = changedIds.length > 0;

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function retry() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  function setOne(registrationId: string, attendance: AttendanceStatus) {
    setDraft((prev) => ({ ...prev, [registrationId]: attendance }));
  }

  function selectAllPresent() {
    setDraft((prev) => {
      const next = { ...prev };
      for (const r of confirmed) next[r.id] = "present";
      return next;
    });
  }

  function resetDraft() {
    setDraft({ ...saved });
  }

  async function save() {
    if (!dirty || saving) return;
    setSaving(true);
    setError("");
    const updates = changedIds.map((registrationId) => ({
      registrationId,
      attendance: draft[registrationId] ?? "pending",
    }));
    const res = await saveEventAttendance(id, updates);
    if (res.error) {
      setError(res.error.message);
      showToast(res.error.message, "error");
      setSaving(false);
      return;
    }
    const nextSaved = { ...saved };
    for (const u of updates) nextSaved[u.registrationId] = u.attendance;
    setSaved(nextSaved);
    setDraft(nextSaved);
    showToast(`Saved attendance for ${updates.length} student${updates.length === 1 ? "" : "s"}.`, "success");
    setSaving(false);
  }

  const presentCount = confirmed.filter((r) => (draft[r.id] ?? "pending") === "present").length;
  const absentCount = confirmed.filter((r) => (draft[r.id] ?? "pending") === "absent").length;
  const pendingCount = confirmed.length - presentCount - absentCount;

  return (
    <AdminGuard section="attendance">
      <div style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, flex: "1 1 220px", fontSize: 28 }}>Attendance</h1>
          <Link href={`/admin/events/${encodeURIComponent(id)}/registrations`} className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Registrations
          </Link>
          <Link href="/admin/events" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
            Back to events
          </Link>
        </div>

        {loading ? (
          <div className="card" style={{ padding: 20 }}>
            <p className="muted" style={{ margin: 0 }}>Loading attendance checklist...</p>
          </div>
        ) : error && !data ? (
          <div className="card" style={{ padding: 20 }} role="alert">
            <p style={{ margin: "0 0 6px", color: "var(--danger)", fontWeight: 600 }}>Could not load attendance</p>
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
                Confirmed registrants: {confirmed.length} · Present {presentCount} · Absent{" "}
                {absentCount} · Pending {pendingCount}
              </p>
              {data.registrations.length > confirmed.length ? (
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                  {data.registrations.length - confirmed.length} cancelled or payment-pending
                  registration(s) are not shown because only confirmed registrants can be marked.
                </p>
              ) : null}
            </section>

            {dirty ? (
              <div
                className="card"
                role="status"
                style={{
                  padding: 12,
                  borderColor: "var(--warning)",
                  background: "color-mix(in srgb, var(--warning) 10%, var(--surface))",
                }}
              >
                <strong style={{ fontSize: 14 }}>You have unsaved attendance changes.</strong>
                <span className="muted" style={{ display: "block", fontSize: 13, marginTop: 2 }}>
                  Save before leaving this page or your changes will be lost.
                </span>
              </div>
            ) : null}

            {error ? (
              <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>
                {error}
              </p>
            ) : null}

            <section className="card" style={{ padding: 16, display: "grid", gap: 10 }}>
              <label className="field-label">
                <span>Search confirmed registrants</span>
                <input
                  className="input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, email, roll number, department"
                />
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn" onClick={selectAllPresent} disabled={confirmed.length === 0}>
                  Select all present
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={!dirty || saving}>
                  {saving ? "Saving..." : `Save attendance${dirty ? ` (${changedIds.length})` : ""}`}
                </button>
                <button type="button" className="btn btn-ghost" onClick={resetDraft} disabled={!dirty || saving}>
                  Discard changes
                </button>
              </div>
            </section>

            {confirmed.length === 0 ? (
              <div className="card" style={{ padding: 24, textAlign: "center" }}>
                <p style={{ margin: 0, fontWeight: 600 }}>No confirmed registrants</p>
                <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
                  Attendance can only be marked for confirmed registrations.
                </p>
              </div>
            ) : visible.length === 0 ? (
              <div className="card" style={{ padding: 24, textAlign: "center" }}>
                <p style={{ margin: 0, fontWeight: 600 }}>No matching registrants</p>
                <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
                  Try a different search.
                </p>
              </div>
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                {visible.map((r) => {
                  const value = draft[r.id] ?? "pending";
                  const changed = value !== (saved[r.id] ?? "pending");
                  return (
                    <li
                      key={r.id}
                      className="card"
                      style={{
                        padding: 12,
                        display: "flex",
                        gap: 12,
                        alignItems: "center",
                        flexWrap: "wrap",
                        borderColor: changed ? "var(--warning)" : "var(--border)",
                      }}
                    >
                      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{r.name}</div>
                        <div className="muted" style={{ fontSize: 12, marginTop: 2, overflowWrap: "anywhere" }}>
                          {r.email} · {r.rollNo} · {r.department} · {r.semester || "—"}
                        </div>
                        {changed ? (
                          <div style={{ fontSize: 12, color: "var(--warning)", marginTop: 3 }}>Unsaved change</div>
                        ) : null}
                      </div>
                      <label style={{ display: "grid", gap: 4, minWidth: 150 }}>
                        <span className="sr-only">Attendance for {r.name}</span>
                        <select
                          className="select"
                          value={value}
                          onChange={(e) => setOne(r.id, e.target.value as AttendanceStatus)}
                          aria-label={`Attendance for ${r.name}`}
                          style={{
                            borderColor:
                              value === "present"
                                ? "var(--success)"
                                : value === "absent"
                                  ? "var(--danger)"
                                  : "var(--border)",
                          }}
                        >
                          {(["pending", "present", "absent"] as AttendanceStatus[]).map((s) => (
                            <option key={s} value={s}>
                              {ATTENDANCE_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </AdminGuard>
  );
}
