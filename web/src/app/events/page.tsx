"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { EventRegisterButton, type EventWithRegistration } from "../../components/events/EventRegisterButton";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { formatDateTime, isRegistrationOpen, registrationClosedReason } from "../../lib/utils";
import { listEvents } from "../../lib/api";
import { features } from "../../config/features";

type LoadState = "loading" | "ready" | "error";

function EventsPageInner() {
  const searchParams = useSearchParams();
  const focus = searchParams.get("focus");
  const [state, setState] = useState<LoadState>("loading");
  const [events, setEvents] = useState<EventWithRegistration[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "upcoming">("all");
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      setError(null);
      const res = await listEvents({ upcoming: true, openFirst: true });
      if (!active) return;
      if (res.error) {
        setError(res.error.message || "Could not load events.");
        setState("error");
        return;
      }
      setEvents(Array.isArray(res.data) ? res.data : []);
      setState("ready");
    })();
    return () => { active = false; };
  }, [reloadKey]);

  useEffect(() => {
    if (!focus || state !== "ready") return;
    const el = document.getElementById(`event-${focus}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focus, state]);

  const visible = useMemo(() => {
    let out = events;
    if (filter === "open") out = out.filter((e) => isRegistrationOpen(e));
    if (typeFilter !== "all") out = out.filter((e) => (e.type || "other") === typeFilter);
    const needle = q.trim().toLowerCase();
    if (needle) out = out.filter((e) => `${e.title} ${e.description || ""} ${e.venue || ""} ${e.type || ""}`.toLowerCase().includes(needle));
    return out;
  }, [events, filter, typeFilter, q]);

  function onEventChange(next: EventWithRegistration) {
    setEvents((prev) => prev.map((e) => (e.id === next.id ? next : e)));
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>IEDC EVENTS</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Events</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Upcoming workshops, hackathons and more. Register directly from an event card.
        </p>
        <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {([
              ["all", "All"],
              ["open", "Open for registration"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="btn"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                style={{
                  minHeight: 38,
                  padding: "8px 12px",
                  background: filter === key ? "var(--accent-soft)" : "var(--surface)",
                  borderColor: filter === key ? "var(--accent)" : "var(--border)",
                  color: filter === key ? "var(--accent)" : "var(--text-muted)",
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ flex: "1 1 220px" }}>
              <span className="sr-only" style={{ position: "absolute", left: -9999 }}>Search events</span>
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events..." aria-label="Search events" />
            </label>
            <label>
              <span className="sr-only" style={{ position: "absolute", left: -9999 }}>Filter by type</span>
              <select className="input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by type" style={{ minWidth: 160 }}>
                <option value="all">All types</option>
                <option value="workshop">Workshop</option>
                <option value="hackathon">Hackathon</option>
                <option value="talk">Talk</option>
                <option value="meetup">Meetup</option>
                <option value="competition">Competition</option>
                <option value="other">Other</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      {state === "loading" ? (
        <section className="card" style={{ padding: 16 }}>
          <div style={{ display: "grid", gap: 10 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ padding: 14, border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-soft)" }}>
                <div style={{ height: 12, width: "30%", background: "var(--surface-muted)", borderRadius: 6 }} />
                <div style={{ height: 16, width: "65%", background: "var(--surface-muted)", borderRadius: 6, marginTop: 10 }} />
                <div style={{ height: 12, width: "45%", background: "var(--surface-muted)", borderRadius: 6, marginTop: 10 }} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {state === "error" ? (
        <section className="card" style={{ padding: 20 }} role="alert">
          <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Could not load events</h2>
          <p className="muted" style={{ margin: "0 0 14px" }}>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
        </section>
      ) : null}

      {state === "ready" ? (
        <section style={{ display: "grid", gap: 12 }}>
          {visible.length === 0 ? (
            <div className="card" style={{ padding: 24, textAlign: "center" }}>
              <p style={{ margin: 0, fontWeight: 600 }}>No events found</p>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
                {filter === "open" ? "No events are open for registration right now." : "No upcoming events right now. Check back soon."}
              </p>
            </div>
          ) : (
            visible.map((event) => {
              const open = isRegistrationOpen(event);
              const highlighted = focus === event.id;
              return (
                <article
                  key={event.id}
                  id={`event-${event.id}`}
                  className="card"
                  style={{
                    padding: 16,
                    borderColor: highlighted ? "var(--accent)" : "var(--border)",
                    boxShadow: highlighted ? "0 0 0 1px var(--accent)" : "none",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", color: "var(--accent)", textTransform: "uppercase", padding: "3px 8px", borderRadius: 999, background: "var(--accent-soft)", border: "1px solid color-mix(in srgb, var(--accent) 14%, var(--border))" }}>
                          {(event.type || "event")}
                        </span>
                        <StatusBadge status={open ? "open" : "closed"} />
                      </div>
                      <h2 style={{ margin: 0, fontSize: 20, lineHeight: 1.3 }}>
                        <Link href={`/events/${event.id}`}>{event.title}</Link>
                      </h2>
                      <p className="muted" style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.6 }}>
                        {event.description}
                      </p>
                      <div className="muted" style={{ marginTop: 10, fontSize: 13, lineHeight: 1.7, display: "grid", gap: 2 }}>
                        <div>{formatDateTime(event.startAt || event.date)}</div>
                        <div>{event.venue}{event.mode ? ` · ${event.mode}` : ""}</div>
                        {typeof event.capacity === "number" ? (
                          <div>{event.registeredCount ?? 0} / {event.capacity} registered</div>
                        ) : null}
                        {features.paidEvents ? (
                          <div>{(typeof event.fee === "number" && event.fee > 0) ? `Fee: ₹${event.fee}` : "Free"}</div>
                        ) : null}
                        {!open && !event.registered ? (
                          <div>{registrationClosedReason(event)}</div>
                        ) : null}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <Link href={`/events/${event.id}`} className="btn" style={{ minHeight: 40 }}>Details</Link>
                      <EventRegisterButton event={event} onChange={onEventChange} />
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : null}
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="card" style={{ padding: 20 }}><p className="muted">Loading events...</p></div>}>
      <EventsPageInner />
    </Suspense>
  );
}
