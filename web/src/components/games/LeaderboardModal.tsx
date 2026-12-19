"use client";

import { useEffect, useState } from "react";
import { Modal } from "./GameShell";
import { fetchLeaderboard, type LeaderboardResponse } from "../../lib/games-client";

type Period = "daily" | "weekly" | "alltime";

function formatEntry(gameId: string, e: { score?: number | null; timeMs?: number | null; moves?: number | null; attempts?: number | null; level?: number | null }) {
  if (gameId === "mini-sudoku") return e.timeMs ? `${Math.round(e.timeMs / 1000)}s` : "-";
  if (gameId === "memory-match") return e.timeMs ? `${Math.round(e.timeMs / 1000)}s / ${e.moves ?? "-"} moves` : "-";
  if (gameId === "word-guess") return e.attempts ? `${e.attempts}/6` : (e.score ? `${e.score}/6` : "-");
  if (typeof e.score === "number") return String(e.score);
  return "-";
}

export function LeaderboardModal({ gameId, gameName, open, onClose }: { gameId: string; gameName: string; open: boolean; onClose: () => void }) {
  const [period, setPeriod] = useState<Period>("alltime");
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    // check auth lightly
    fetch("/api/me", { cache: "no-store" }).then(r => { if (active) setSignedOut(r.status === 401); }).catch(() => {});
    fetchLeaderboard(gameId, period, 20).then((res) => {
      if (!active) return;
      if (res.error) { setError(res.error); setData(null); }
      else setData(res.data || null);
      setLoading(false);
    });
    return () => { active = false; };
  }, [open, gameId, period]);

  return (
    <Modal title={`${gameName} leaderboard`} open={open} onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <div role="tablist" aria-label="Leaderboard period" style={{ display: "inline-flex", gap: 4, padding: 4, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-soft)", flexWrap: "wrap", width: "fit-content" }}>
          {([["daily", "Today"], ["weekly", "This week"], ["alltime", "All time"]] as [Period, string][]).map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={period === v} onClick={() => setPeriod(v)}
              style={{ minHeight: 34, padding: "6px 10px", borderRadius: 10, border: "1px solid " + (period === v ? "var(--accent)" : "transparent"), background: period === v ? "var(--accent-soft)" : "transparent", color: period === v ? "var(--accent)" : "var(--text-muted)", fontSize: 12, fontWeight: period === v ? 700 : 500, cursor: "pointer" }}>{l}</button>
          ))}
        </div>

        {signedOut ? <p className="muted" style={{ margin: 0, fontSize: 13 }}>Signed out? You can still play. <a href="/profile?next=/games" style={{ color: "var(--accent)" }}>Sign in</a> to submit scores and appear on leaderboards.</p> : null}

        {loading ? <p className="muted" style={{ margin: 0 }}>Loading leaderboard...</p> : null}
        {error ? <p style={{ margin: 0, color: "var(--danger)", fontSize: 13 }}>{error}</p> : null}

        {!loading && !error && data ? (
          data.entries.length === 0 ? (
            <div style={{ padding: 16, borderRadius: 12, background: "var(--bg-soft)", border: "1px solid var(--border)" }}>
              <p style={{ margin: 0, fontWeight: 600 }}>No scores yet</p>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 13 }}>Be the first to finish a round this period.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
              {data.entries.map((e, i) => (
                <div key={`${e.rank}-${i}-${e.dateKey || ""}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 10px", borderRadius: 10, background: e.isMe ? "var(--accent-soft)" : "var(--bg-soft)", border: "1px solid " + (e.isMe ? "color-mix(in srgb, var(--accent) 30%, var(--border))" : "var(--border)") }}>
                  <span style={{ width: 28, fontWeight: 800, color: e.rank <= 3 ? "var(--accent)" : "var(--text-muted)", fontSize: 13 }}>#{e.rank}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: e.isMe ? 700 : 500, color: "var(--text)" }}>{e.name}{e.isMe ? " (you)" : ""}</div>
                    {e.semester ? <div className="muted" style={{ fontSize: 11 }}>{e.semester}</div> : null}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{formatEntry(gameId, e)}</div>
                </div>
              ))}
            </div>
          )
        ) : null}

        {!loading && data?.me && !data.entries.some((e) => e.isMe) ? (
          <div style={{ marginTop: 4, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
            <p className="muted" style={{ margin: "0 0 6px", fontSize: 12 }}>Your rank</p>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 10px", borderRadius: 10, background: "var(--accent-soft)", border: "1px solid color-mix(in srgb, var(--accent) 30%, var(--border))" }}>
              <span style={{ width: 28, fontWeight: 800, color: "var(--accent)", fontSize: 13 }}>#{data.me.rank}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{data.me.name} (you)</div>
                {data.me.semester ? <div className="muted" style={{ fontSize: 11 }}>{data.me.semester}</div> : null}
              </div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{formatEntry(gameId, data.me)}</div>
            </div>
          </div>
        ) : null}

        <p className="muted" style={{ margin: 0, fontSize: 11, lineHeight: 1.6 }}>
          Names shown as first name + last initial. You can hide yourself in Settings → Games. Scores are casual (plausibility-checked, not cheat-proof).
        </p>
      </div>
    </Modal>
  );
}
