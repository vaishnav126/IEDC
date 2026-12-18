export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "accent" | "success" | "warning" | "danger" }) {
  const cls = tone === "success" ? "status-open" : tone === "danger" ? "status-closed" : tone === "warning" ? "status-warn" : tone === "accent" ? "status-neutral" : "status-neutral";
  return <span className={`status-pill ${cls}`}>{children}</span>;
}
