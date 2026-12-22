"use client";

import Link from "next/link";
import type { Event } from "../../lib/types";
import { formatDateTime, isRegistrationOpen } from "../../lib/utils";
import { StatusBadge } from "../ui/StatusBadge";
import { EventRegisterButton, type EventWithRegistration } from "../events/EventRegisterButton";
import { features } from "../../config/features";

type Props = {
  events: EventWithRegistration[];
  error?: string | null;
  onEventChange?: (next: EventWithRegistration) => void;
};

const TYPE_LABELS: Record<string, string> = {
  workshop: "Workshop",
  hackathon: "Hackathon",
  talk: "Talk",
  meetup: "Meetup",
  competition: "Competition",
  other: "Event",
};

const MODE_LABELS: Record<string, string> = {
  online: "Online",
  offline: "Offline",
  hybrid: "Hybrid",
};

export function EventPreviewList({ events, error, onEventChange }: Props) {
  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12, gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span aria-hidden style={{ width: 3, height: 18, borderRadius: 999, background: "var(--accent)", flexShrink: 0 }} />
          <h2 style={{ margin: 0, fontSize: 18 }}>Upcoming Events</h2>
        </div>
        <Link href="/events" className="muted" style={{ fontSize: 13, fontWeight: 500 }}>
          View all
        </Link>
      </div>

      {error ? (
        <div
          role="status"
          style={{
            padding: 14,
            borderRadius: 12,
            border: "1px solid color-mix(in srgb, var(--danger) 30%, var(--border))",
            background: "color-mix(in srgb, var(--danger) 6%, var(--surface))",
            color: "var(--danger)",
            fontSize: 14,
          }}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>Could not load events</p>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>{error}</p>
        </div>
      ) : events.length === 0 ? (
        <div style={{ padding: "18px 4px", textAlign: "center" }}>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>No upcoming events right now.</p>
          <Link href="/events" style={{ display: "inline-block", marginTop: 8, fontSize: 13, color: "var(--accent)", fontWeight: 600 }}>
            Browse all events
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {events.map((event) => {
            const open = isRegistrationOpen(event);
            const typeLabel = TYPE_LABELS[event.type || "other"] || "Event";
            const modeLabel = MODE_LABELS[event.mode || "offline"] || "Offline";
            return (
              <article
                key={event.id}
                style={{
                  padding: 14,
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  background: "var(--bg-soft)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: "0.04em",
                          color: "var(--accent)",
                          textTransform: "uppercase",
                          padding: "3px 8px",
                          borderRadius: 999,
                          background: "var(--accent-soft)",
                          border: "1px solid color-mix(in srgb, var(--accent) 14%, var(--border))",
                        }}
                      >
                        {typeLabel}
                      </span>
                      <StatusBadge status={open ? "open" : "closed"} />
                    </div>
                    <div style={{ fontWeight: 600, color: "var(--text)", lineHeight: 1.35 }}>{event.title}</div>
                  </div>
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 8, lineHeight: 1.5 }}>
                  <div>{formatDateTime(event.startAt || event.date)}</div>
                  <div>{event.venue} · {modeLabel}</div>
                </div>
                <div style={{ marginTop: 12, display: "flex", gap: 10, fontSize: 13, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <Link href={`/events/${event.id}`} style={{ fontWeight: 600, color: "var(--accent)" }}>
                      View details
                    </Link>
                    {features.paidEvents ? (
                      <span className="muted" style={{ fontSize: 12 }}>{(typeof event.fee === "number" && event.fee > 0) ? `Fee: ₹${event.fee}` : "Free"}</span>
                    ) : null}
                  </div>
                  <EventRegisterButton event={event} compact onChange={onEventChange} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
