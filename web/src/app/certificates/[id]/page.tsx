"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getCertificate, type CertificateDetail } from "../../../lib/api";
import { formatDateTime } from "../../../lib/utils";
import { siteConfig } from "../../../config/site";

type LoadState = "loading" | "ready" | "not_found" | "forbidden" | "signed_out" | "error";

export default function CertificatePrintPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : Array.isArray(params?.id) ? params.id[0] : "";
  const [state, setState] = useState<LoadState>("loading");
  const [detail, setDetail] = useState<CertificateDetail | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setState("loading");
    setError("");
    (async () => {
      const res = await getCertificate(id);
      if (!active) return;
      if (res.error) {
        if (res.error.status === 401) setState("signed_out");
        else if (res.error.status === 404) setState("not_found");
        else if (res.error.status === 403) setState("forbidden");
        else {
          setError(res.error.message);
          setState("error");
        }
        return;
      }
      setDetail(res.data);
      setState("ready");
    })();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  useEffect(() => {
    if (state !== "ready") return;
    if (typeof window === "undefined") return;
    if (!window.location.search.includes("print=1")) return;
    const t = window.setTimeout(() => window.print(), 350);
    return () => window.clearTimeout(t);
  }, [state]);

  if (state === "loading") {
    return (
      <div className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0 }}>Loading certificate...</p>
      </div>
    );
  }

  if (state === "signed_out") {
    return (
      <section className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Sign in to view this certificate</h1>
        <p className="muted">Certificates are private to the student who earned them and IEDC admins.</p>
        <Link
          href={`/login?next=${encodeURIComponent(`/certificates/${id}`)}`}
          className="btn btn-primary"
        >
          Sign in
        </Link>
      </section>
    );
  }

  if (state === "forbidden") {
    return (
      <section className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Certificate is private</h1>
        <p className="muted">You do not have permission to view this certificate.</p>
        <Link href="/certificates" className="btn">Back to certificates</Link>
      </section>
    );
  }

  if (state === "not_found") {
    return (
      <section className="card" style={{ padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>Certificate not found</h1>
        <p className="muted">This certificate may have been revoked or the link is incorrect.</p>
        <Link href="/certificates" className="btn">Back to certificates</Link>
      </section>
    );
  }

  if (state === "error" || !detail) {
    return (
      <section className="card" style={{ padding: 20 }} role="alert">
        <h1 style={{ marginTop: 0 }}>Could not load certificate</h1>
        <p className="muted">{error || "Please try again."}</p>
        <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </button>
      </section>
    );
  }

  const cert = detail.certificate;
  const event = detail.event;
  const available = cert.status === "available";
  const eventDate = event?.startAt || event?.date || cert.eventTitle;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div
        className="no-print"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}
      >
        <Link href="/certificates" className="btn btn-ghost" style={{ minHeight: 38, padding: "8px 12px" }}>
          ← Back to certificates
        </Link>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.print()}
            disabled={!available}
          >
            Print / Save as PDF
          </button>
        </div>
      </div>

      {!available ? (
        <div className="card no-print" role="status" style={{ padding: 14, borderColor: "var(--warning)" }}>
          <p style={{ margin: 0, fontSize: 14 }}>
            This certificate is not ready yet (status: {cert.status}). It cannot be printed.
          </p>
        </div>
      ) : null}

      <article className="certificate-sheet" aria-label={`Certificate for ${cert.studentName}`}>
        <p className="certificate-kicker">{siteConfig.name}</p>
        <h1 className="certificate-title">Certificate of Participation</h1>
        <div className="certificate-rule" aria-hidden="true" />
        <p className="muted" style={{ margin: 0, fontSize: 15 }}>This is to certify that</p>
        <p className="certificate-name">{cert.studentName}</p>
        <div className="certificate-rule" aria-hidden="true" />
        <p className="muted" style={{ margin: "0 0 8px", fontSize: 14 }}>has participated in</p>
        <p className="certificate-event">{cert.eventTitle}</p>
        <p className="certificate-meta">
          {eventDate ? <span>Held on {formatDateTime(eventDate as string)}</span> : null}
          {event?.venue ? <span> · {event.venue}</span> : null}
          <br />
          {cert.issuedAt ? <span>Issued on {formatDateTime(cert.issuedAt)}</span> : null}
        </p>
        <div className="certificate-signature">
          <div>
            <div style={{ borderTop: "1px solid #999", paddingTop: 8, minWidth: 160 }}>
              {/* Signature placeholder: mock certificate has no signatory image */}
              IEDC Faculty Coordinator
            </div>
          </div>
          <div>
            <div style={{ borderTop: "1px solid #999", paddingTop: 8, minWidth: 160 }}>
              {siteConfig.collegeName}
            </div>
          </div>
        </div>
        <p className="muted" style={{ margin: "22px 0 0", fontSize: 11, overflowWrap: "anywhere" }}>
          Certificate ID: {cert.id}
        </p>
      </article>
    </div>
  );
}
