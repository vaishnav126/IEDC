"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "var(--font-family, Inter, Segoe UI, Arial, sans-serif)", background: "var(--bg-soft, #FAF7F5)", color: "var(--text, #1F1A17)" }}>
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <div className="card" style={{ maxWidth: 560, width: "100%", padding: 24 }}>
            <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>IEDC TEC CONNECT</p>
            <h1 style={{ margin: "8px 0 8px", fontSize: 28 }}>Something went wrong</h1>
            <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>An unexpected error occurred. Please try again.</p>
            <button onClick={() => reset()} className="btn btn-primary" style={{ marginTop: 16 }}>Try again</button>
          </div>
        </div>
      </body>
    </html>
  );
}
