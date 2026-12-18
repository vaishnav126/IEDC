import Link from "next/link";
import type { HomeSummary } from "../../lib/home-data";

type Props = {
  summary: HomeSummary;
};

export function QuickStatusStrip({ summary }: Props) {
  const items = [
    {
      href: "/my-events",
      value: summary.upcomingRegistrations,
      label: summary.upcomingRegistrations === 1 ? "upcoming registration" : "upcoming registrations",
      icon: "📋",
    },
    {
      href: "/certificates",
      value: summary.certificatesAvailable,
      label: summary.certificatesAvailable === 1 ? "certificate available" : "certificates available",
      icon: "🎓",
    },
  ];

  return (
    <section aria-label="Your status" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="card"
          style={{
            padding: 16,
            display: "flex",
            alignItems: "center",
            gap: 12,
            minHeight: 72,
          }}
        >
          <span
            aria-hidden
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "var(--surface-muted)",
              border: "1px solid var(--border)",
              display: "grid",
              placeItems: "center",
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            {item.icon}
          </span>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.1, color: "var(--text)" }}>{item.value}</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{item.label}</div>
          </div>
        </Link>
      ))}
    </section>
  );
}
