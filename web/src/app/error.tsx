"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface unexpected errors in the browser console for diagnostics.
    console.error(error);
  }, [error]);

  return (
    <div className="card" style={{ padding: 24, maxWidth: 640, margin: "24px auto" }} role="alert">
      <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>
        IEDC TEC CONNECT
      </p>
      <h1 style={{ margin: "8px 0 8px", fontSize: 28 }}>Something went wrong</h1>
      <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
        An unexpected error occurred while loading this page. Please try again or return home.
      </p>
      {error.digest ? (
        <p className="muted" style={{ margin: "8px 0 0", fontSize: 12 }}>
          Error reference: {error.digest}
        </p>
      ) : null}
      <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn btn-primary" onClick={() => reset()}>
          Try again
        </button>
        <Link href="/" className="btn">
          Go home
        </Link>
      </div>
    </div>
  );
}
