import type { Event } from "../../lib/types";
import { isRegistrationOpen } from "../../lib/utils";
import { StatusBadge } from "./StatusBadge";
import { features } from "../../config/features";

const TYPE_LABELS: Record<string, string> = { workshop: "Workshop", hackathon: "Hackathon", talk: "Talk", meetup: "Meetup", competition: "Competition", other: "Event" };

export function EventCardHeader({ event }: { event: Pick<Event, "type" | "registrationOpen" | "registrationDeadline" | "capacity" | "registeredCount" | "startAt" | "date" | "fee"> & { title: string } }) {
  const open = isRegistrationOpen(event as Event);
  const typeLabel = TYPE_LABELS[event.type || "other"] || "Event";
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", color: "var(--text-muted)", textTransform: "uppercase" }}>{typeLabel}</span>
      <StatusBadge status={open ? "open" : "closed"} />
      {features.paidEvents ? (
        typeof event.fee === "number" && event.fee > 0 ? (
          <span className="pill">₹{event.fee}</span>
        ) : (
          <span className="pill">Free</span>
        )
      ) : null}
    </div>
  );
}
