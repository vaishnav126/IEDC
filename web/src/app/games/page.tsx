"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GAME_ITEMS } from "../../config/navigation";
import { getGameStats } from "../../lib/game-storage";
import { fetchGameConfigs, fetchMyGameStats, syncLocalGamesToServer } from "../../lib/games-client";

function GameIcon({ icon }: { icon: string }) {
  const common = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  switch (icon) {
    case "word": return <svg {...common}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>;
    case "sudoku": return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>;
    case "merge": return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="8.5" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v1.5a1 1 0 0 0 1 1H10M17.5 10v1.5a1 1 0 0 1-1 1H14"/></svg>;
    case "memory": return <svg {...common}><rect x="3" y="4" width="7" height="9" rx="1.5"/><rect x="14" y="4" width="7" height="9" rx="1.5"/><path d="M7 17h10"/><path d="M9 20h6"/></svg>;
    case "circuit": return <svg {...common}><path d="M9 6h6v4H9zM4 8h5M15 8h5M9 16H7a2 2 0 0 1-2-2v-2M15 16h2a2 2 0 0 0 2-2v-2"/><circle cx="12" cy="16" r="2"/></svg>;
    case "quiz": return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>;
    case "puzzle": return <svg {...common}><path d="M19.4 14.3a2 2 0 0 0-1.8-1.3H16v-2h1.6a2 2 0 0 0 1.8-2.9A2 2 0 0 0 17.6 7H16V5.6A1.6 1.6 0 0 0 14.4 4H13v-.6a2 2 0 1 0-4 0V4H7.4A1.6 1.6 0 0 0 5.8 5.6V7H5a2 2 0 1 0 0 4h.8v2H4.2a2 2 0 1 0 0 4h1.6v1.4A1.6 1.6 0 0 0 7.4 20H9v.6a2 2 0 1 0 4 0V20h1.4a1.6 1.6 0 0 0 1.6-1.6V17h1.6a2 2 0 0 0 1.8-2.7Z"/></svg>;
    case "type": return <svg {...common}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>;
    case "hash": return <svg {...common}><line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/></svg>;
    default: return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>;
  }
}

export default function GamesPage() {
  const [ready, setReady] = useState(false);
  const [statsMap, setStatsMap] = useState<Record<string, { currentStreak: number }>>({});
  const [configMap, setConfigMap] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setReady(true);
    const map: Record<string, { currentStreak: number }> = {};
    for (const g of GAME_ITEMS) {
      if (g.ready) {
        try {
          const s = getGameStats(g.key);
          map[g.key] = { currentStreak: s.currentStreak || 0 };
        } catch { /* ignore */ }
      }
    }
    setStatsMap(map);
    // Fetch server config (enabled/disabled). Fails safely to default enabled.
    fetchGameConfigs().then(setConfigMap).catch(() => {});
    // One-time post-login sync (no-op when signed out / already synced), then show updated server stats/streaks.
    let active = true;
    fetch("/api/me", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok || !active) return;
        await syncLocalGamesToServer();
        const remote = await fetchMyGameStats();
        if (!active || !remote.data || remote.data.length === 0) return;
        setStatsMap((prev) => {
          const next = { ...prev };
          for (const row of remote.data!) {
            if (row && typeof row.gameId === "string") {
              const cur = next[row.gameId]?.currentStreak || 0;
              next[row.gameId] = { currentStreak: Math.max(cur, Number(row.currentStreak) || 0) };
            }
          }
          return next;
        });
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const overallStreak = Object.values(statsMap).reduce((best, s) => Math.max(best, s.currentStreak || 0), 0);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>PLAY &amp; LEARN</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Game Center</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Quick games and challenges for the IEDC community. More games will be added here.
        </p>
        {ready && overallStreak > 0 ? (
          <p className="muted" style={{ margin: "10px 0 0", fontSize: 12, fontWeight: 600 }}>
            Best active streak: <span style={{ color: "var(--accent)" }}>{overallStreak} {overallStreak === 1 ? "day" : "days"}</span>
          </p>
        ) : null}
      </section>

      <section>
        {GAME_ITEMS.length === 0 ? (
          <div className="card" style={{ padding: 28, textAlign: "center" }}>
            <div style={{ fontSize: 36, marginBottom: 8 }} aria-hidden="true">🎮</div>
            <h2 style={{ margin: 0, fontSize: 20 }}>Coming soon</h2>
            <p className="muted" style={{ margin: "8px auto 0", maxWidth: 420, lineHeight: 1.7, fontSize: 14 }}>
              We&apos;re building fun IEDC games and challenges. Check back soon.
            </p>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {GAME_ITEMS.map((game) => {
              const serverEnabled = configMap[game.key] !== false; // default enabled
              const available = game.status === "available" && game.ready && serverEnabled;
              const streak = statsMap[game.key]?.currentStreak || 0;
              const inner = (
                <div className="card card-interactive" style={{ padding: 18, height: "100%", opacity: available ? 1 : 0.9 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                    <div
                      aria-hidden="true"
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        background: "var(--accent-soft)",
                        color: "var(--accent)",
                        display: "grid",
                        placeItems: "center",
                        border: "1px solid color-mix(in srgb, var(--accent) 18%, var(--border))",
                      }}
                    >
                      <GameIcon icon={game.icon} />
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {game.daily ? <span className="status-pill status-neutral" style={{ fontSize: 10 }}>Daily</span> : null}
                      <span className={`status-pill ${available ? "status-open" : "status-neutral"}`}>
                        {available ? "Play" : "Coming soon"}
                      </span>
                    </div>
                  </div>
                  <h2 style={{ margin: "14px 0 6px", fontSize: 18 }}>{game.title}</h2>
                  <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>{game.description}</p>
                  {available && streak > 0 ? (
                    <p style={{ margin: "10px 0 0", fontSize: 12, color: "var(--accent)", fontWeight: 600 }}>
                      {streak}-day streak
                    </p>
                  ) : null}
                  {!available ? (
                    <p className="muted" style={{ margin: "12px 0 0", fontSize: 12 }}>
                      {ready ? (serverEnabled ? "This game will be available in a future update." : "Temporarily disabled by admin.") : ""}
                    </p>
                  ) : null}
                </div>
              );

              return available && game.href ? (
                <Link key={game.key} href={game.href} style={{ textDecoration: "none" }}>{inner}</Link>
              ) : (
                <div key={game.key}>{inner}</div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card" style={{ padding: 16 }}>
        <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }}>
          Want to suggest a game? Drop the idea in the <Link href="/ideas" style={{ color: "var(--accent)", fontWeight: 600 }}>Idea Bin</Link>.
        </p>
      </section>
    </div>
  );
}
