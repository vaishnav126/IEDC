"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMe, listMyCertificates, type CertificateItem } from "../../lib/api";
import { formatDateTime } from "../../lib/utils";

type LoadState = "loading" | "ready" | "error" | "signed_out";

export default function CertificatesPage() {
  const [state, setState] = useState<LoadState>("loading");
  const [items, setItems] = useState<CertificateItem[]>([]);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setState("loading");
    setError("");
    (async () => {
      const me = await getMe({ skipAuthRedirect: true });
      if (!active) return;
      if (me.error) {
        if (me.error.status === 401 || me.error.status === 403) setState("signed_out");
        else {
          setError(me.error.message);
          setState("error");
        }
        return;
      }
      const res = await listMyCertificates();
      if (!active) return;
      if (res.error) {
        if (res.error.status === 401) setState("signed_out");
        else {
          setError(res.error.message);
          setState("error");
        }
        return;
      }
      setItems(res.data || []);
      setState("ready");
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  if (state === "loading") {
    return (
      <div className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0 }}>Loading certificates...</p>
      </div>
    );
  }
  if (state === "signed_out") {
    return (
      <section className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 28 }}>Certificates</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Sign in to view and download your certificates.</p>
        <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link href={`/login?next=${encodeURIComponent("/certificates")}`} className="btn btn-primary">Sign in</Link>
          <Link href="/" className="btn">Back to home</Link>
        </div>
      </section>
    );
  }
  if (state === "error") {
    return (
      <section className="card" style={{ padding: 20 }} role="alert">
        <h1 style={{ marginTop: 0 }}>Could not load certificates</h1>
        <p className="muted">{error}</p>
        <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </button>
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ACCOUNT</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Certificates</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
          Certificates issued for events you attended. Open a certificate to view it, then use Print → Save as PDF to download a copy.
        </p>
      </section>
      <section style={{ display: "grid", gap: 10 }}>
        {items.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No certificates yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.7 }}>
              Certificates appear here after you attend an event and the IEDC team issues them.
            </p>
            <Link href="/events" className="btn" style={{ marginTop: 14 }}>Explore events</Link>
          </div>
        ) : (
          items.map((c) => {
            const href = c.certificateUrl || `/certificates/${encodeURIComponent(c.id)}`;
            return (
              <article key={c.id} className="card" style={{ padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                    <span className={`status-pill ${c.status === "available" ? "status-open" : "status-warn"}`}>
                      {c.status === "available" ? "Available" : "Processing"}
                    </span>
                    <h2 style={{ margin: "8px 0 4px", fontSize: 18 }}>{c.eventTitle}</h2>
                    <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                      {c.issuedAt ? `Issued ${formatDateTime(c.issuedAt)}` : "Issue date pending"}
                    </p>
                    {c.studentName ? (
                      <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>{c.studentName}</p>
                    ) : null}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {c.status === "available" ? (
                      <>
                        <Link
                          className="btn btn-primary"
                          href={href}
                          style={{ minHeight: 40, padding: "8px 12px" }}
                        >
                          View
                        </Link>
                        <Link
                          className="btn"
                          href={`${href}${href.includes("?") ? "&" : "?"}print=1`}
                          style={{ minHeight: 40, padding: "8px 12px" }}
                        >
                          Download / Print PDF
                        </Link>
                      </>
                    ) : (
                      <button className="btn" disabled>Not ready</button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
