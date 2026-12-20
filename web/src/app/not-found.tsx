import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card" style={{ padding: 24, maxWidth: 640, margin: "24px auto", textAlign: "center" }}>
      <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>404</p>
      <h1 style={{ margin: "8px 0 8px", fontSize: 30 }}>Page not found</h1>
      <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>The page you’re looking for doesn’t exist or was moved.</p>
      <div style={{ marginTop: 16, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <Link href="/" className="btn btn-primary">Go home</Link>
        <Link href="/events" className="btn">Events</Link>
      </div>
    </div>
  );
}
