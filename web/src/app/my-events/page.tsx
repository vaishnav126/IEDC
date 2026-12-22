"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cancelRegistration, listMyRegistrations, type MyRegistration } from "../../lib/api";
import { formatDateTime } from "../../lib/utils";
import { useToast } from "../../components/ui/ToastProvider";
import { features } from "../../config/features";

type LoadState = "loading" | "ready" | "error" | "signed_out";

function MyEventsPageInner() {
  const nextPath = "/my-events";
  const { showToast } = useToast();
  const [state, setState] = useState<LoadState>("loading");
  const [items, setItems] = useState<MyRegistration[]>([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [now, setNow] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      setError("");
      // listMyRegistrations is auth-required; a 401 means "signed out" on this page.
      const res = await listMyRegistrations({ skipAuthRedirect: true });
      if (!active) return;
      if (res.error) {
        if (res.error.status === 401) {
          setState("signed_out");
          return;
        }
        setError(res.error.message || "Could not load registrations.");
        setState("error");
        return;
      }
      setItems(res.data || []);
      setNow(Date.now());
      setState("ready");
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const filtered = useMemo(() => {
    return items.filter((r) => {
      const d = new Date(r.event?.date || r.event?.startAt || r.registeredAt).getTime();
      const isPast = !Number.isNaN(d) && d < now;
      return tab === "past" ? isPast : !isPast;
    });
  }, [items, tab, now]);

  const onCancel = useCallback(
    async (eventId: string) => {
      if (busyId) return;
      setBusyId(eventId);
      const res = await cancelRegistration(eventId, { skipAuthRedirect: true });
      setBusyId(null);
      if (res.error) {
        showToast(res.error.message || "Could not cancel registration.", "error");
        return;
      }
      setItems((prev) =>
        prev.map((r) => (r.eventId === eventId ? { ...r, status: "cancelled" } : r)),
      );
      showToast("Registration cancelled.", "success");
    },
    [busyId, showToast],
  );

  if (state === "loading") {
    return (
      <div className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0 }}>Loading your registrations...</p>
      </div>
    );
  }

  if (state === "signed_out") {
    return (
      <section className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 28 }}>My Registered Events</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Sign in to see the events you registered for.</p>
        <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="btn btn-primary">Sign in</Link>
          <Link href="/events" className="btn">Browse events</Link>
        </div>
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="card" style={{ padding: 20 }} role="alert">
        <h1 style={{ marginTop: 0, fontSize: 24 }}>Could not load registrations</h1>
        <p className="muted">{error || "Please try again."}</p>
        <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </button>
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>My Registered Events</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Track your event registrations, attendance, and certificates.</p>
        <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(["upcoming", "past"] as const).map((k) => (
            <button key={k} type="button" className="btn" aria-pressed={tab === k} onClick={() => setTab(k)}
              style={{ minHeight: 38, padding: "8px 12px", background: tab === k ? "var(--accent-soft)" : "var(--surface)", borderColor: tab === k ? "var(--accent)" : "var(--border)", color: tab === k ? "var(--accent)" : "var(--text-muted)" }}>
              {k === "upcoming" ? "Upcoming" : "Past"}
            </button>
          ))}
        </div>
      </section>

      <section style={{ display: "grid", gap: 10 }}>
        {filtered.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>{tab === "upcoming" ? "No upcoming registrations" : "No past registrations"}</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              {tab === "upcoming" ? "When you register for an event, it will appear here." : "Past event registrations will appear here."}
            </p>
            {tab === "upcoming" ? <Link href="/events" className="btn btn-primary" style={{ marginTop: 14 }}>Browse events</Link> : null}
          </div>
        ) : filtered.map((r) => {
          const rawStatus = r.status || "registered";
          // Paid-events UI is hidden when the feature flag is off; treat legacy pending as confirmed.
          const status = rawStatus === "pending_payment" && !features.paidEvents ? "confirmed" : rawStatus;
          const label = status === "pending_payment" ? "Payment pending" : status === "confirmed" ? "Confirmed" : status === "cancelled" ? "Cancelled" : "Registered";
          const tone = status === "cancelled" ? "status-closed" : status === "pending_payment" ? "status-warn" : "status-open";
          const attendance = r.attendance || "pending";
          const attendanceLabel = attendance === "present" ? "Present" : attendance === "absent" ? "Absent" : "Pending";
          const attendanceTone = attendance === "present" ? "status-open" : attendance === "absent" ? "status-closed" : "status-neutral";
          const cert = r.certificate;
          const certAvailable = cert && cert.status === "available";
          const cancelled = status === "cancelled";
          return (
            <article key={r.id} className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                    <span className={`status-pill ${tone}`}>{label}</span>
                    {!cancelled ? (
                      <span className={`status-pill ${attendanceTone}`} aria-label={`Attendance: ${attendanceLabel}`}>
                        Attendance: {attendanceLabel}
                      </span>
                    ) : null}
                  </div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>
                    <Link href={`/events/${encodeURIComponent(r.eventId)}`}>{r.event?.title || "Event"}</Link>
                  </h2>
                  <div className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.7, display: "grid", gap: 2 }}>
                    <div>{formatDateTime(r.event?.startAt || r.event?.date || "")}</div>
                    <div>{r.event?.venue || "Venue TBA"}</div>
                    {!cancelled ? (
                      <div>
                        Certificate:{" "}
                        {certAvailable && cert ? (
                          <Link href={`/certificates/${encodeURIComponent(cert.id)}`} style={{ color: "var(--accent)", fontWeight: 600 }}>
                            Available — view
                          </Link>
                        ) : cert && cert.status === "processing" ? (
                          "Processing"
                        ) : cert && cert.status === "not_eligible" ? (
                          "Not eligible"
                        ) : (
                          "Not issued yet"
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Link href={`/events/${encodeURIComponent(r.eventId)}`} className="btn" style={{ minHeight: 38, padding: "8px 12px" }}>View event</Link>
                  {certAvailable && cert ? (
                    <Link href={`/certificates/${encodeURIComponent(cert.id)}`} className="btn btn-primary" style={{ minHeight: 38, padding: "8px 12px" }}>
                      View certificate
                    </Link>
                  ) : null}
                  {!cancelled ? (
                    <button type="button" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }} disabled={busyId === r.eventId} onClick={() => void onCancel(r.eventId)}>
                      {busyId === r.eventId ? "Cancelling..." : "Cancel"}
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

export default function MyEventsPage() {
  return <MyEventsPageInner />;
}
