"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signup } from "../../lib/api";
import { syncLocalGamesToServer } from "../../lib/games-client";

function SignupInner() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") || "/profile";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) { setError("Enter your full name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email address."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    const cleanPhone = phone.replace(/[\s-]/g, "");
    if (cleanPhone && !/^(\+91)?[6-9]\d{9}$/.test(cleanPhone)) { setError("Enter a valid Indian mobile number (10 digits, optional +91)."); return; }
    setBusy(true);
    const res = await signup({ name: name.trim(), email: email.trim(), password, phone: cleanPhone || undefined });
    setBusy(false);
    if (res.error) { setError(res.error.message); return; }
    void syncLocalGamesToServer();
    router.push(next);
    router.refresh();
  }

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 24 }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30 }}>Create account</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Join IEDC TEC CONNECT to register for events and track your activity.</p>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12, marginTop: 18 }} noValidate>
          <label className="field-label"><span>Full name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" required />
          </label>
          <label className="field-label"><span>Email</span>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@college.edu" required />
          </label>
          <label className="field-label"><span>Phone number (optional)</span>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="10-digit mobile number" />
          </label>
          <label className="field-label"><span>Password</span>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 6 characters" required />
          </label>
          {error ? <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p> : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Creating account..." : "Create account"}</button>
        </form>

        <p className="muted" style={{ margin: "14px 0 0", fontSize: 13 }}>
          Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`} style={{ color: "var(--accent)" }}>Sign in</Link>
        </p>
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 12, lineHeight: 1.6 }}>
          UI only / mock-capable. TODO(backend): real signup (college email/Google later).
        </p>
      </section>
    </div>
  );
}

export default function SignupPage() {
  return <Suspense fallback={<div className="card" style={{ padding: 20 }}><p className="muted">Loading...</p></div>}><SignupInner /></Suspense>;
}
