"use client";

import Link from "next/link";

export function ImportantNoticeBanner({ notice }: { notice: { message: string; linkUrl?: string; linkLabel?: string } }) {
  const inner = (
    <div
      className="card"
      style={{
        padding: "12px 14px",
        background: "var(--accent-soft)",
        borderColor: "color-mix(in srgb, var(--accent) 35%, var(--border))",
        borderLeft: "3px solid var(--accent)",
        boxShadow: "inset 3px 0 12px -6px var(--glow-color)",
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          background: "var(--surface)",
          border: "1px solid color-mix(in srgb, var(--accent) 25%, var(--border))",
          display: "grid",
          placeItems: "center",
          color: "var(--accent)",
          flexShrink: 0,
          fontSize: 14,
          fontWeight: 700,
        }}
      >
        !
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", color: "var(--accent)", textTransform: "uppercase" }}>
          Important notice
        </p>
        <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--text)", lineHeight: 1.6 }}>{notice.message}</p>
        {notice.linkUrl ? (
          <span style={{ display: "inline-block", marginTop: 6, fontSize: 13, fontWeight: 600, color: "var(--accent)" }}>
            {notice.linkLabel || "Read more"} →
          </span>
        ) : null}
      </div>
    </div>
  );

  if (notice.linkUrl) {
    const external = /^https?:\/\//i.test(notice.linkUrl);
    if (external) {
      return <a href={notice.linkUrl} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>{inner}</a>;
    }
    return <Link href={notice.linkUrl} style={{ textDecoration: "none" }}>{inner}</Link>;
  }
  return inner;
}
