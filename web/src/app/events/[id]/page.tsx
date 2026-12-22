"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { Event } from "../../../lib/types";
import { formatDateTime, isRegistrationOpen, registrationClosedReason } from "../../../lib/utils";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { EventRegisterButton, type EventWithRegistration } from "../../../components/events/EventRegisterButton";
import { getEvent } from "../../../lib/api";
import { features } from "../../../config/features";

function pad2(n: number) { return String(n).padStart(2, "0"); }
function toIcsDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}
function escIcs(s: string) { return (s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
function downloadEventIcs(event: EventWithRegistration) {
  const startIso = event.startAt || event.date;
  const start = toIcsDate(startIso);
  if (!start) return;
  const endIso = event.endAt || new Date(new Date(startIso).getTime() + 60 * 60 * 1000).toISOString();
  const end = toIcsDate(endIso);
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IEDC TEC CONNECT//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${escIcs(event.id)}@iedc-tec-connect`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escIcs(event.title)}`,
    `DESCRIPTION:${escIcs(event.description || "")}`,
    `LOCATION:${escIcs(event.venue || "")}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${(event.title || "event").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event"}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function shareEvent(event: EventWithRegistration) {
  const url = typeof window !== "undefined" ? window.location.href : "";
  try {
    if (navigator.share) { await navigator.share({ title: event.title, text: `Check out this IEDC event: ${event.title}`, url }); return; }
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); alert("Event link copied."); return; }
  } catch { return; }
  window.prompt("Copy event link:", url);
}

export default function EventDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : Array.isArray(params?.id) ? params?.id[0] : "";
  const [event, setEvent] = useState<EventWithRegistration | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "not_found" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) {
      setState("not_found");
      return;
    }
    let active = true;
    (async () => {
      setState("loading");
      setError(null);
      const res = await getEvent(id);
      if (!active) return;
      if (res.error) {
        if (res.error.status === 404) {
          setState("not_found");
          return;
        }
        setError(res.error.message || "Could not load event.");
        setState("error");
        return;
      }
      setEvent(res.data);
      setState("ready");
    })();
    return () => { active = false; };
  }, [id, reloadKey]);

  if (state === "loading") return <div className="card" style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading event...</p></div>;
  if (state === "not_found") {
    return (
      <div className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Event not found</h1>
        <p className="muted">This event may have been removed.</p>
        <Link href="/events" className="btn btn-primary">Browse events</Link>
      </div>
    );
  }
  if (state === "error" || !event) {
    return (
      <div className="card" style={{ padding: 20 }} role="alert">
        <h1 style={{ marginTop: 0 }}>Could not load event</h1>
        <p className="muted" style={{ color: "var(--danger)" }}>{error || "Please try again."}</p>
        <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
      </div>
    );
  }

  const open = isRegistrationOpen(event);
  const closedReason = registrationClosedReason(event);
  const full = typeof event.capacity === "number" && typeof event.registeredCount === "number" && event.registeredCount >= event.capacity;
  const pendingPayment =
    features.paidEvents && event.registrationStatus === "pending_payment";

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>EVENT DETAILS</p>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {event.type || "Event"}
          </span>
          <StatusBadge status={open ? "open" : "closed"} />
          {event.registered ? <span className={`status-pill ${pendingPayment ? "status-warn" : "status-open"}`}>{pendingPayment ? "Payment pending" : "Registered"}</span> : null}
        </div>
        <h1 style={{ margin: "10px 0 8px", fontSize: 30, lineHeight: 1.2 }}>{event.title}</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>{event.description}</p>
      </section>

      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Schedule & venue</h2>
        <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
          <Info label="Date & time" value={formatDateTime(event.startAt || event.date)} />
          <Info label="Venue" value={event.venue || "TBA"} />
          <Info label="Mode" value={event.mode || "Offline"} />
          <Info label="Registration deadline" value={formatDateTime(event.registrationDeadline || event.startAt || event.date)} />
          <Info label="Capacity" value={typeof event.capacity === "number" ? `${event.registeredCount ?? 0} / ${event.capacity} registered` : "Open capacity"} />
          {features.paidEvents ? (
            <Info label="Fee" value={(typeof event.fee === "number" && event.fee > 0) ? `Rs. ${event.fee}` : "Free"} />
          ) : null}
          {full && !event.registered ? <Info label="Availability" value="This event is full." /> : null}
          {closedReason && !event.registered && !full ? <Info label="Registration" value={closedReason} /> : null}
        </div>

        <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <EventRegisterButton event={event} onChange={setEvent} />
          <button type="button" className="btn" onClick={() => downloadEventIcs(event)}>Add to calendar</button>
          <button type="button" className="btn" onClick={() => void shareEvent(event)}>Share</button>
          <Link href="/events" className="btn">Back to events</Link>
        </div>
        <p className="muted" style={{ margin: "12px 0 0", fontSize: 12, lineHeight: 1.6 }}>
          One tap registers you using your profile. If you&apos;re not signed in, you&apos;ll be asked to sign in and brought back here.
        </p>
      </section>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
      <span className="muted" style={{ fontSize: 14 }}>{label}</span>
      <span style={{ fontSize: 14, color: "var(--text)", fontWeight: 500, textAlign: "right" }}>{value}</span>
    </div>
  );
}
