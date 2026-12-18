import Link from "next/link";

export default function TermsPage() {
  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 860, margin: "0 auto" }}>
      <section className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>LEGAL</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30 }}>Terms of Use</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Basic rules for using IEDC TEC CONNECT (placeholder draft).</p>
      </section>
      <section className="card" style={{ padding: 20, lineHeight: 1.8, fontSize: 15 }}>
        <p style={{ marginTop: 0 }}><strong>Note:</strong> This is a placeholder draft for development. Review and approve with Thejus Engineering College / IEDC before launch.</p>
        <h2 style={{ fontSize: 18 }}>Using the app</h2>
        <p>IEDC TEC CONNECT is provided for students and staff of Thejus Engineering College to view IEDC updates, register for events, and access related resources. Use accurate information and do not misuse the app.</p>
        <h2 style={{ fontSize: 18 }}>Accounts and content</h2>
        <p>You are responsible for information you submit (profile details, registrations, idea submissions). Do not submit harmful, misleading, or inappropriate content. IEDC admins may remove content or manage access as needed.</p>
        <h2 style={{ fontSize: 18 }}>Events and registrations</h2>
        <p>Event details, fees, capacity, and availability may change. Registration status (including pending payment/confirmed/cancelled) is shown in the app. Certificates are issued only when eligibility requirements are met.</p>
        <h2 style={{ fontSize: 18 }}>Changes</h2>
        <p>These terms and the app may be updated. Continued use after updates means you accept the updated terms.</p>
        <h2 style={{ fontSize: 18 }}>Contact</h2>
        <p>Questions? Contact <a href="mailto:iedc@thejusengg.ac.in" style={{ color: "var(--accent)" }}>iedc@thejusengg.ac.in</a> (confirm official contact before launch).</p>
        <div style={{ marginTop: 16 }}><Link href="/settings" className="btn">Back to settings</Link></div>
      </section>
    </div>
  );
}
