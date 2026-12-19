"use client";

import Link from "next/link";
type GameShellProps = {
  title: string;
  children: React.ReactNode;
  onHowToPlay?: () => void;
  onStats?: () => void;
  onLeaderboard?: () => void;
  rightSlot?: React.ReactNode;
  status?: React.ReactNode;
};

export function GameShell({ title, children, onHowToPlay, onStats, onLeaderboard, rightSlot, status }: GameShellProps) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <Link
          href="/games"
          className="btn btn-ghost"
          aria-label="Back to Game Center"
          style={{ minHeight: 40, padding: "8px 12px", textDecoration: "none" }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span style={{ marginLeft: 4 }}>Games</span>
        </Link>
        <h1 style={{ margin: 0, fontSize: 22, lineHeight: 1.2, flex: 1, minWidth: 120 }}>{title}</h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {rightSlot}
          {onHowToPlay ? (
            <button type="button" className="btn btn-ghost" onClick={onHowToPlay} aria-label="How to play" style={{ minHeight: 40, minWidth: 40, padding: "8px 10px" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" />
              </svg>
              <span style={{ marginLeft: 6, fontSize: 13 }}>Help</span>
            </button>
          ) : null}
          {onStats ? (
            <button type="button" className="btn btn-ghost" onClick={onStats} aria-label="Stats" style={{ minHeight: 40, minWidth: 40, padding: "8px 10px" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" />
              </svg>
              <span style={{ marginLeft: 6, fontSize: 13 }}>Stats</span>
            </button>
          ) : null}
          {onLeaderboard ? (
            <button type="button" className="btn btn-ghost" onClick={onLeaderboard} aria-label="Leaderboard" style={{ minHeight: 40, minWidth: 40, padding: "8px 10px" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 21h8" /><path d="M12 17v4" /><path d="M7 4h10" /><path d="M17 4v5a5 5 0 0 1-10 0V4" /><path d="M5 8a2 2 0 0 0 2 2h0" /><path d="M19 8a2 2 0 0 1-2 2h0" />
              </svg>
              <span style={{ marginLeft: 6, fontSize: 13 }}>Leaderboard</span>
            </button>
          ) : null}
        </div>
      </div>
      {status ? <div>{status}</div> : null}
      {children}
    </div>
  );
}

export function Modal({
  title,
  open,
  onClose,
  children,
  actions,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", padding: 16 }}
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.35)", border: "none" }}
      />
      <div className="card" style={{ position: "relative", width: "min(520px, 100%)", maxHeight: "calc(100vh - 48px)", overflow: "auto", padding: 20, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>{title}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close" style={{ minHeight: 36, minWidth: 36, padding: 6 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div>{children}</div>
        {actions ? <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>{actions}</div> : null}
      </div>
    </div>
  );
}

export type StatsView = {
  played: number;
  wins: number;
  currentStreak: number;
  bestStreak: number;
  bestScore?: number;
  bestTimeMs?: number;
  scoreLabel?: string; // e.g. "Best score" / "Best moves"
  timeLabel?: string;
  extra?: Array<{ label: string; value: string | number }>;
};

export function StatsModal({ open, onClose, stats, title = "Stats" }: { open: boolean; onClose: () => void; stats: StatsView; title?: string }) {
  const items: Array<{ label: string; value: string | number }> = [
    { label: "Played", value: stats.played },
    { label: "Wins", value: stats.wins },
    { label: "Win %", value: stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0 },
    { label: "Streak", value: stats.currentStreak },
    { label: "Best streak", value: stats.bestStreak },
  ];
  if (typeof stats.bestScore === "number") items.push({ label: stats.scoreLabel || "Best score", value: stats.bestScore });
  if (typeof stats.bestTimeMs === "number") items.push({ label: stats.timeLabel || "Best time", value: formatMs(stats.bestTimeMs) });
  if (stats.extra) items.push(...stats.extra);
  return (
    <Modal title={title} open={open} onClose={onClose}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 10 }}>
        {items.map((it) => (
          <div key={it.label} className="card" style={{ padding: "12px 10px", textAlign: "center", background: "var(--bg-soft)" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: "var(--accent)" }}>{it.value}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{it.label}</div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function formatMs(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export async function shareResult(text: string, showToast: (msg: string, kind?: "success" | "error" | "info") => void): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch {
      // fall through to copy (user cancelled or share unsupported)
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Result copied to clipboard.", "success");
      return;
    } catch {
      // fall through
    }
  }
  // last resort
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showToast("Result copied to clipboard.", "success");
  } catch {
    showToast("Could not share result.", "error");
  }
}

export function ResultModal({
  open,
  onClose,
  title,
  message,
  stats,
  shareText,
  onPlayAgain,
  onShare,
  playAgainLabel = "Play again",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  stats?: StatsView;
  shareText?: string;
  onPlayAgain?: () => void;
  onShare?: () => void;
  playAgainLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <Modal
      title={title}
      open={open}
      onClose={onClose}
      actions={
        <>
          {shareText || onShare ? (
            <button type="button" className="btn btn-ghost" onClick={onShare} style={{ minHeight: 44 }}>Share</button>
          ) : null}
          {onPlayAgain ? (
            <button type="button" className="btn btn-primary" onClick={onPlayAgain} style={{ minHeight: 44 }}>{playAgainLabel}</button>
          ) : null}
        </>
      }
    >
      <div style={{ display: "grid", gap: 14 }}>
        {message ? <p style={{ margin: 0, lineHeight: 1.7 }}>{message}</p> : null}
        {children}
        {stats ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(80px, 1fr))", gap: 8 }}>
            {[
              { label: "Played", value: stats.played },
              { label: "Wins", value: stats.wins },
              { label: "Streak", value: stats.currentStreak },
              { label: "Best streak", value: stats.bestStreak },
            ].map((it) => (
              <div key={it.label} style={{ textAlign: "center", padding: "8px 4px", borderRadius: 10, background: "var(--bg-soft)", border: "1px solid var(--border)" }}>
                <div style={{ fontWeight: 800, fontSize: 18, color: "var(--accent)" }}>{it.value}</div>
                <div className="muted" style={{ fontSize: 11 }}>{it.label}</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
