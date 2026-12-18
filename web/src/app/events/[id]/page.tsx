"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { Event } from "../../lib/types";
import { formatDateTime, isRegistrationOpen } from "../../lib/utils";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { EventRegisterButton, type EventWithRegistration } from "../../components/events/EventRegisterButton";

export default function EventDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : Array.isArray(params?.id) ? params?.id[0] : "";
  const [event, setEvent] = useState<EventWithRegistration | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "not_found" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      setState("loading");
      try {
        const res = await fetch(`/api/events/${encodeURIComponent(id)}`, { cache: "no-store" });
        const json = (await res.json().catch(() => ({}))) as { data?: EventWithRegistration; error?: { message?: string } };
        if (!active) return;
        if (res.status === 404) { setState("not_found"); return; }
        if (!res.ok || !json.data) throw new Error(json.error?.message || "Could not load event.");
        setEvent(json.data);
        setState("ready");
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Could not load event.");
        setState("error");
      }
    })();
    return () => { active = false; };
  }, [id]);

  if (state === "loading") {
    return <div className="card" style={{ padding: 20 }}><p className="muted">Loading event…</p></div>;
  }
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
      <div className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Could not load event</h1>
        <p className="muted" style={{ color: "var(--danger)" }}>{error}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  }

  const open = isRegistrationOpen(event);
  const full = typeof event.capacity === "number" && typeof event.registeredCount === "number" && event.registeredCount >= event.capacity;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>EVENT DETAILS</p>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {event.type || "Event"}
          </span>
          <StatusBadge status={open ? "open" : "closed"} />
          {event.registered ? <span className="status-pill status-open">Registered</span> : null}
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
          <Info label="Fee" value={(typeof event.fee === "number" && event.fee > 0) ? `₹${event.fee}` : "Free"} />
          {full && !event.registered ? <Info label="Availability" value="This event is full." /> : null}
        </div>

        <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <EventRegisterButton event={event} onChange={setEvent} />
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
