export default function Loading() {
  return (
    <div className="card" style={{ padding: 24 }} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only" style={{ position: "absolute", left: -9999 }}>
        Loading
      </span>
      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ height: 12, width: "28%", background: "var(--surface-muted)", borderRadius: 6 }} />
        <div style={{ height: 22, width: "58%", background: "var(--surface-muted)", borderRadius: 6 }} />
        <div style={{ height: 12, width: "82%", background: "var(--surface-muted)", borderRadius: 6 }} />
        <div style={{ height: 12, width: "65%", background: "var(--surface-muted)", borderRadius: 6 }} />
      </div>
      <p className="muted" style={{ margin: "14px 0 0", fontSize: 13 }}>Loading...</p>
    </div>
  );
}
