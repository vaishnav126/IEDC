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
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            aria-hidden
            style={{
              width: 4,
              height: 22,
              borderRadius: 999,
              background: "var(--accent)",
              flexShrink: 0,
            }}
          />
          <h2 id="all-sections-heading" style={{ margin: 0, fontSize: 20 }}>
            All Sections
          </h2>
        </div>
        <p className="muted" style={{ margin: "6px 0 0 14px", fontSize: 13 }}>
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
                background: "var(--accent-soft)",
                border: "1px solid color-mix(in srgb, var(--accent) 18%, var(--border))",
                display: "grid",
                placeItems: "center",
                fontSize: 18,
                flexShrink: 0,
                color: "var(--accent)",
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
