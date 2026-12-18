type Status = "open" | "closed" | "registered" | "pending" | "present" | "absent" | "available" | "processing";

const labels: Record<Status, string> = {
  open: "Open",
  closed: "Closed",
  registered: "Registered",
  pending: "Pending",
  present: "Present",
  absent: "Absent",
  available: "Available",
  processing: "Processing",
};

const tone: Record<Status, string> = {
  open: "status-open",
  closed: "status-closed",
  registered: "status-neutral",
  pending: "status-warn",
  present: "status-open",
  absent: "status-closed",
  available: "status-open",
  processing: "status-warn",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-pill ${tone[status]}`}>{labels[status]}</span>;
}
