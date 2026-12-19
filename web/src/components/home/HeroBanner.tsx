import Link from "next/link";
import { siteConfig } from "../../config/site";

export function HeroBanner() {
  return (
    <section
      className="card"
      style={{
        padding: 24,
        background: "var(--gradient-hero), linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)",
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
        <Link href="/events" className="btn btn-primary" style={{ textDecoration: "none" }}>
          Explore Upcoming Events
        </Link>
        <Link href="/notices" className="btn" style={{ textDecoration: "none" }}>
          View Notices
        </Link>
      </div>
    </section>
  );
}

