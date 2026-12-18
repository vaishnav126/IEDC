"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Inter, Segoe UI, Arial, sans-serif", background: "#F7F8FA", color: "#1F2933" }}>
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <div style={{ maxWidth: 560, width: "100%", background: "#fff", border: "1px solid #E6E8EB", borderRadius: 16, padding: 24 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", color: "#6B7280" }}>IEDC TEC CONNECT</p>
            <h1 style={{ margin: "8px 0 8px", fontSize: 28 }}>Something went wrong</h1>
            <p style={{ margin: 0, color: "#6B7280", lineHeight: 1.7 }}>An unexpected error occurred. Please try again.</p>
            <button onClick={() => reset()} style={{ marginTop: 16, minHeight: 44, padding: "10px 16px", borderRadius: 12, border: "1px solid #D9480F", background: "#D9480F", color: "#fff", fontWeight: 600, cursor: "pointer" }}>Try again</button>
          </div>
        </div>
      </body>
    </html>
  );
}
