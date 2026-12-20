import Link from "next/link";
import type { Notice } from "../../lib/types";
import { formatDateTime } from "../../lib/utils";

type Props = {
  notices: Notice[];
  error?: string | null;
};

const CATEGORY_LABELS: Record<NonNullable<Notice["category"]>, string> = {
  general: "General",
  event: "Event",
  important: "Important",
  result: "Result",
};

export function NoticePreviewList({ notices, error }: Props) {
  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12, gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span aria-hidden style={{ width: 3, height: 18, borderRadius: 999, background: "var(--accent)", flexShrink: 0 }} />
          <h2 style={{ margin: 0, fontSize: 18 }}>Latest Notices</h2>
        </div>
        <Link href="/notices" className="muted" style={{ fontSize: 13, fontWeight: 500 }}>
          View all
        </Link>
      </div>

      {error ? (
        <div
          role="status"
          style={{
            padding: 14,
            borderRadius: 12,
            border: "1px solid color-mix(in srgb, var(--danger) 30%, var(--border))",
            background: "color-mix(in srgb, var(--danger) 8%, var(--surface))",
            color: "var(--danger)",
            fontSize: 14,
          }}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>Could not load notices</p>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>{error}</p>
        </div>
      ) : notices.length === 0 ? (
        <div style={{ padding: "18px 4px", textAlign: "center" }}>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>No announcements yet. Check back soon.</p>
          <Link href="/notices" style={{ display: "inline-block", marginTop: 8, fontSize: 13, color: "var(--accent)", fontWeight: 600 }}>
            Go to Notice Board
          </Link>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {notices.map((notice) => (
            <Link
              key={notice.id}
              href="/notices"
              style={{
                display: "block",
                padding: 14,
                border: "1px solid var(--border)",
                borderRadius: 12,
                background: "var(--bg-soft)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.04em",
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                  }}
                >
                  {notice.category ? CATEGORY_LABELS[notice.category] : null}
                </span>
                {notice.pinned ? (
                  <span
                    style={{
                      fontSize: 11,
                      color: "var(--accent)",
                      fontWeight: 700,
                      padding: "3px 8px",
                      borderRadius: 999,
                      background: "var(--accent-soft)",
                    }}
                  >
                    Pinned
                  </span>
                ) : null}
              </div>
              <div style={{ fontWeight: 600, marginTop: 6, color: "var(--text)", lineHeight: 1.35 }}>
                {notice.title}
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                {formatDateTime(notice.date ?? "")}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

