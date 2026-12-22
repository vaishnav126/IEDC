"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { login } from "../../lib/api";
import { safeNextPath } from "../../lib/utils";
import { syncLocalGamesToServer } from "../../lib/games-client";
import { Logo } from "../../components/ui/Logo";

function LoginInner() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email address."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setBusy(true);
    const res = await login({ email: email.trim(), password });
    setBusy(false);
    if (res.error) { setError(res.error.message); return; }
    // One-time sync of local game stats after login (best-effort, non-blocking).
    void syncLocalGamesToServer();
    router.push(next);
    router.refresh();
  }

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <Logo size={36} />
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>IEDC TEC CONNECT</span>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30 }}>Sign in</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Sign in to register for events and manage your IEDC TEC CONNECT account.</p>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12, marginTop: 18 }} noValidate>
          <label className="field-label"><span>Email</span>
            <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" required />
          </label>
          <label className="field-label"><span>Password</span>
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" required />
          </label>
          {error ? <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>{error}</p> : null}
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        </form>

        <p className="muted" style={{ margin: "14px 0 0", fontSize: 13 }}>
          Don&apos;t have an account? <Link href={`/signup?next=${encodeURIComponent(next)}`} style={{ color: "var(--accent)" }}>Create one</Link>
        </p>
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 12, lineHeight: 1.6 }}>
          Sign-in uses the IEDC API client; mock mode is available for local and demo builds. Real college/Google sign-in is planned with the backend.
        </p>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div className="card" style={{ padding: 20 }}><p className="muted">Loading...</p></div>}><LoginInner /></Suspense>;
}
