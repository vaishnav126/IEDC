import type { Event } from "../../lib/types";
import { formatDateTime, isRegistrationOpen } from "../../lib/utils";

export function EventSummaryCard({ event }: { event: Event }) {
  const open = isRegistrationOpen(event);
  const deadlinePassed = event.registrationDeadline ? new Date(event.registrationDeadline).getTime() < Date.now() : false;
  const full =
    typeof event.capacity === "number" &&
    typeof event.registeredCount === "number" &&
    event.registeredCount >= event.capacity;

  const statusLabel = !event.registrationOpen
    ? "Closed"
    : deadlinePassed
      ? "Deadline passed"
      : full
        ? "Full"
        : open
          ? "Open for registration"
          : "Closed";

  const statusTone = open
    ? { bg: "color-mix(in srgb, var(--success) 12%, transparent)", color: "var(--success)", border: "color-mix(in srgb, var(--success) 30%, var(--border))" }
    : { bg: "color-mix(in srgb, var(--danger) 10%, transparent)", color: "var(--danger)", border: "color-mix(in srgb, var(--danger) 30%, var(--border))" };

  const seatsLeft =
    typeof event.capacity === "number" && typeof event.registeredCount === "number"
      ? Math.max(event.capacity - event.registeredCount, 0)
      : null;

  return (
    <section className="card" style={{ padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
        <div>
          <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 0.4 }}>
            EVENT SUMMARY
          </p>
          <h1 style={{ margin: "8px 0 6px", fontSize: 28, lineHeight: 1.2 }}>{event.title}</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            {formatEventType(event.type)} • {formatMode(event.mode)}
          </p>
        </div>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "6px 12px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 700,
            background: statusTone.bg,
            color: statusTone.color,
            border: `1px solid ${statusTone.border}`,
            whiteSpace: "nowrap",
          }}
        >
          {statusLabel}
        </span>
      </div>

      <div
        style={{
          marginTop: 16,
          display: "grid",
          gap: 10,
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        }}
      >
        <Meta label="Date & time" value={formatDateTime(event.startAt ?? "")} />
        <Meta label="Venue" value={event.venue || "To be announced"} />
        <Meta label="Registration deadline" value={formatDateTime(event.registrationDeadline ?? "")} />
        <Meta
          label="Seats"
          value={
            typeof event.capacity === "number"
              ? `${seatsLeft} left of ${event.capacity}`
              : "No capacity limit"
          }
        />
      </div>

      {event.description ? (
        <p className="muted" style={{ margin: "14px 0 0", fontSize: 14, lineHeight: 1.7 }}>
          {event.description}
        </p>
      ) : null}
    </section>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: "10px 12px", borderRadius: 12, background: "var(--bg-soft)", border: "1px solid var(--border)" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 0.4 }}>
        {label}
      </div>
      <div style={{ marginTop: 4, fontSize: 14, color: "var(--text)", lineHeight: 1.5 }}>{value}</div>
    </div>
  );
}

function formatEventType(type: Event["type"]) {
  const map: Record<NonNullable<Event["type"]>, string> = {
    workshop: "Workshop",
    hackathon: "Hackathon",
    talk: "Talk",
    meetup: "Meetup",
    competition: "Competition",
    other: "Event",
  };
  return type ? map[type] || "Event" : "Event";
}

function formatMode(mode: Event["mode"]) {
  const map: Record<NonNullable<Event["mode"]>, string> = {
    online: "Online",
    offline: "Offline",
    hybrid: "Hybrid",
  };
  return mode ? map[mode] || mode : "";
}

