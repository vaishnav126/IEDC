import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 860, margin: "0 auto" }}>
      <section className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>LEGAL</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30 }}>Privacy Policy</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>How IEDC TEC CONNECT handles student information (placeholder draft).</p>
      </section>
      <section className="card" style={{ padding: 20, lineHeight: 1.8, fontSize: 15 }}>
        <p style={{ marginTop: 0 }}><strong>Note:</strong> This is a placeholder policy for development. Review and approve with Thejus Engineering College / IEDC before launch.</p>
        <h2 style={{ fontSize: 18 }}>Information we collect</h2>
        <p>When you use IEDC TEC CONNECT, we may collect: your name, college email address, phone number, college/semester details, profile photo (if you upload one), event registrations, and idea submissions you choose to provide.</p>
        <h2 style={{ fontSize: 18 }}>How we use it</h2>
        <p>We use this information to manage your account, process event registrations, show your registrations/certificates, communicate important IEDC updates, and operate the app. Phone number and email are intended to be visible only to you and authorized IEDC admins (Student Lead / Faculty Coordinator), not to other students.</p>
        <h2 style={{ fontSize: 18 }}>Storage and security</h2>
        <p>Data should be stored securely by the college/IEDC backend. Do not upload sensitive personal information beyond what is requested. Profile photos should be used only for account identification within the app.</p>
        <h2 style={{ fontSize: 18 }}>Your choices</h2>
        <p>You can update profile details in the app. You may request account deletion from Settings; final deletion/retention will follow college policy once backend deletion is enabled.</p>
        <h2 style={{ fontSize: 18 }}>Contact</h2>
        <p>For privacy questions, contact the IEDC team at <a href="mailto:iedc@thejusengg.ac.in" style={{ color: "var(--accent)" }}>iedc@thejusengg.ac.in</a> (confirm official contact before launch).</p>
        <div style={{ marginTop: 16 }}><Link href="/settings" className="btn">Back to settings</Link></div>
      </section>
    </div>
  );
}
