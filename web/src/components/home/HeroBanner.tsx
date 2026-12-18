import Link from "next/link";
import { siteConfig } from "../../config/site";

export function HeroBanner() {
  return (
    <section
      className="card"
      style={{
        padding: 24,
        background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)",
      }}
    >
      <p
        className="muted"
        style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}
      >
        {siteConfig.name}
      </p>
      <h1 style={{ margin: "10px 0 8px", fontSize: "clamp(28px, 5vw, 38px)", lineHeight: 1.15 }}>
        {siteConfig.tagline}
      </h1>
      <p className="muted" style={{ margin: 0, maxWidth: 640, lineHeight: 1.6 }}>
        Stay updated with IEDC announcements, join upcoming events, register with ease, and track your participation in one place.
      </p>
      <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Link
          href="/events"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 44,
            padding: "10px 18px",
            borderRadius: 12,
            background: "var(--accent)",
            color: "var(--bg)",
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          Explore Upcoming Events
        </Link>
        <Link
          href="/notices"
          className="card"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 44,
            padding: "10px 18px",
            fontSize: 14,
            fontWeight: 500,
            background: "var(--surface)",
            color: "var(--text)",
          }}
        >
          View Notices
        </Link>
      </div>
    </section>
  );
}

