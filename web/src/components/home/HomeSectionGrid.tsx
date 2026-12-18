import Link from "next/link";
import { HOME_SECTION_ITEMS } from "../../config/navigation";

const ICONS: Record<string, string> = {
  megaphone: "📢",
  calendar: "📅",
  "clipboard-check": "📝",
  "list-checks": "✅",
  "badge-check": "🏅",
  phone: "☎️",
  user: "👤",
  "book-open": "📚",
  "graduation-cap": "🎓",
};

export function HomeSectionGrid() {
  return (
    <section aria-labelledby="all-sections-heading">
      <div style={{ marginBottom: 12 }}>
        <h2 id="all-sections-heading" style={{ margin: 0, fontSize: 20 }}>
          All Sections
        </h2>
        <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
          Everything you need from the IEDC cell.
        </p>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        {HOME_SECTION_ITEMS.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="card"
            style={{
              padding: 16,
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
              minHeight: 92,
              transition: "border-color 120ms ease, background-color 120ms ease",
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
              {ICONS[item.icon] ?? "•"}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, marginBottom: 4, color: "var(--text)" }}>{item.label}</div>
              <div className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>
                {item.description}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
