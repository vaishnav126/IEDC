"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "../AdminGuard";
import { GAME_ITEMS } from "../../../config/navigation";
import { useToast } from "../../../components/ui/ToastProvider";

type Config = { gameId: string; enabled: boolean; updatedAt?: string };
type ScoreRow = { id: string; userId: string; score?: number|null; timeMs?: number|null; moves?: number|null; attempts?: number|null; level?: number|null; dailyDateKey?: string|null; createdAt: string; won?: boolean|null };
type LbEntry = { rank: number; name: string; semester?: string; score?: number|null; timeMs?: number|null; moves?: number|null; attempts?: number|null; isMe?: boolean; dateKey?: string|null };

function fmtScore(gameId: string, e: { score?: number|null; timeMs?: number|null; moves?: number|null; attempts?: number|null; level?: number|null }) {
  if (gameId === "mini-sudoku") return e.timeMs ? `${Math.round(e.timeMs/1000)}s` : "-";
  if (gameId === "memory-match") return e.timeMs ? `${Math.round(e.timeMs/1000)}s / ${e.moves ?? "-"} moves` : "-";
  if (gameId === "word-guess") return e.attempts ? `${e.attempts}/6` : (e.score ? `${e.score}/6` : "-");
  if (typeof e.score === "number") return String(e.score);
  return "-";
}

export default function AdminGamesPage() {
  const { showToast } = useToast();
  const [configs, setConfigs] = useState<Config[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState("word-guess");
  const [period, setPeriod] = useState<"daily"|"weekly"|"alltime">("alltime");
  const [lb, setLb] = useState<LbEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(true);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [scoresLoading, setScoresLoading] = useState(true);
  const [confirmReset, setConfirmReset] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const fetchConfigs = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/games", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setConfigs(json.data || []);
      else showToast(json?.error?.message || "Failed to load game config.", "error");
    } catch { showToast("Network error loading config.", "error"); }
    finally { setLoading(false); }
  }, [showToast]);

  const fetchLeaderboard = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(selected)}/leaderboard?period=${period}&limit=20`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setLb(json?.data?.entries || []);
      else { setLb([]); showToast(json?.error?.message || "Failed to load leaderboard.", "error"); }
    } catch { setLb([]); }
    finally { setLbLoading(false); }
  }, [period, selected, showToast]);

  const fetchScores = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/games/${encodeURIComponent(selected)}/scores?limit=30`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setScores(json.data || []);
      else { setScores([]); }
    } catch { setScores([]); }
    finally { setScoresLoading(false); }
  }, [selected]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchConfigs(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchConfigs]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLeaderboard();
      void fetchScores();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchLeaderboard, fetchScores]);

  function selectGame(gameId: string) {
    setSelected(gameId);
    setConfirmReset("");
    setLbLoading(true);
    setScoresLoading(true);
  }

  function selectPeriod(nextPeriod: "daily" | "weekly" | "alltime") {
    setPeriod(nextPeriod);
    setConfirmReset("");
    setLbLoading(true);
  }

  async function toggle(gameId: string, enabled: boolean) {
    setBusy(`toggle:${gameId}`);
    try {
      const res = await fetch("/api/admin/games", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gameId, enabled }) });
      const json = await res.json().catch(() => ({}));
      if (res.ok) { showToast(`${gameId} ${enabled ? "enabled" : "disabled"}.`, "success"); void fetchConfigs(); }
      else showToast(json?.error?.message || "Failed to update.", "error");
    } catch { showToast("Network error.", "error"); }
    finally { setBusy(null); }
  }

  async function deleteScore(scoreId: string) {
    if (!confirm("Delete this score? This cannot be undone.")) return;
    setBusy(`del:${scoreId}`);
    try {
      const res = await fetch(`/api/admin/games/${encodeURIComponent(selected)}/scores/${encodeURIComponent(scoreId)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) { showToast("Score deleted.", "success"); void fetchLeaderboard(); void fetchScores(); }
      else showToast(json?.error?.message || "Failed to delete score.", "error");
    } catch { showToast("Network error.", "error"); }
    finally { setBusy(null); }
  }

  async function resetLeaderboard() {
    if (confirmReset !== "RESET") { showToast('Type RESET to confirm.', "error"); return; }
    setBusy("reset");
    try {
      const res = await fetch(`/api/admin/games/${encodeURIComponent(selected)}/leaderboard/reset`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "RESET" }) });
      const json = await res.json().catch(() => ({}));
      if (res.ok) { showToast(`Leaderboard reset (${json?.data?.deleted ?? 0} scores removed).`, "success"); setConfirmReset(""); void fetchLeaderboard(); void fetchScores(); }
      else showToast(json?.error?.message || "Failed to reset leaderboard.", "error");
    } catch { showToast("Network error.", "error"); }
    finally { setBusy(null); }
  }

  const known = GAME_ITEMS.filter((g) => g.ready);

  return (
    <AdminGuard section="games">
      <div style={{ display: "grid", gap: 16 }}>
        <div>
          <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>ADMIN</p>
          <h1 style={{ margin: "8px 0 6px", fontSize: 30 }}>Manage Games</h1>
          <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>Enable/disable games, review leaderboards, remove bad scores, or reset a leaderboard.</p>
        </div>

        <section className="card" style={{ padding: 18 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Game availability</h2>
          <p className="muted" style={{ margin: "6px 0 12px", fontSize: 13 }}>Disabled games are hidden from Game Center and reject new score submissions.</p>
          {loading ? <p className="muted">Loading...</p> : (
            <div style={{ display: "grid", gap: 8 }}>
              {known.map((g) => {
                const cfg = configs.find((c) => c.gameId === g.key);
                const enabled = cfg ? cfg.enabled : true;
                return (
                  <div key={g.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{g.title}</div>
                      <div className="muted" style={{ fontSize: 12 }}>{g.key}{g.daily ? " · daily" : ""}</div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <span className={`status-pill ${enabled ? "status-open" : "status-neutral"}`}>{enabled ? "Enabled" : "Disabled"}</span>
                      <button type="button" className="btn" disabled={busy === `toggle:${g.key}`} onClick={() => void toggle(g.key, !enabled)} style={{ minHeight: 36, padding: "6px 12px" }}>
                        {enabled ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card" style={{ padding: 18 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Leaderboards & moderation</h2>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12, alignItems: "end" }}>
            <label className="field-label" style={{ minWidth: 220 }}>
              <span>Game</span>
              <select className="input" value={selected} onChange={(e) => selectGame(e.target.value)}>
                {known.map((g) => <option key={g.key} value={g.key}>{g.title}</option>)}
              </select>
            </label>
            <div>
              <span className="muted" style={{ display: "block", fontSize: 12, marginBottom: 6 }}>Period</span>
              <div style={{ display: "inline-flex", gap: 4, padding: 4, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg-soft)", flexWrap: "wrap" }}>
                {([["daily","Today"],["weekly","This week"],["alltime","All time"]] as const).map(([v,l]) => (
                  <button key={v} type="button" onClick={() => selectPeriod(v)} aria-pressed={period===v}
                    style={{ minHeight: 34, padding: "6px 10px", borderRadius: 10, border: "1px solid " + (period===v ? "var(--accent)" : "transparent"), background: period===v ? "var(--accent-soft)" : "transparent", color: period===v ? "var(--accent)" : "var(--text-muted)", fontSize: 12, fontWeight: period===v ? 700 : 500, cursor: "pointer" }}>{l}</button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Top entries</h3>
            {lbLoading ? <p className="muted">Loading...</p> : lb.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>No entries for this period.</p> : (
              <div style={{ display: "grid", gap: 6 }}>
                {lb.map((e, i) => (
                  <div key={`${e.rank}-${i}`} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 10px", borderRadius: 10, background: "var(--bg-soft)", border: "1px solid var(--border)" }}>
                    <span style={{ width: 28, fontWeight: 800, color: "var(--accent)", fontSize: 13 }}>#{e.rank}</span>
                    <span style={{ flex: 1, fontSize: 14 }}>{e.name}{e.semester ? <span className="muted"> · {e.semester}</span> : null}</span>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{fmtScore(selected, e)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Recent scores (moderation)</h3>
            <p className="muted" style={{ margin: "0 0 10px", fontSize: 12 }}>Delete a bad/implausible score. This removes the score record; stats may need a reset for full consistency.</p>
            {scoresLoading ? <p className="muted">Loading...</p> : scores.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>No scores found.</p> : (
              <div style={{ display: "grid", gap: 6 }}>
                {scores.map((s) => (
                  <div key={s.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 10px", borderRadius: 10, background: "var(--bg-soft)", border: "1px solid var(--border)", flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", minWidth: 160 }}>{new Date(s.createdAt).toLocaleString("en-IN")}</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>user: {s.userId.slice(0,10)}…</span>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{fmtScore(selected, s)}</span>
                    {s.dailyDateKey ? <span className="muted" style={{ fontSize: 11 }}>day {s.dailyDateKey}</span> : null}
                    <span style={{ flex: 1 }} />
                    <button type="button" className="btn btn-danger" style={{ minHeight: 32, padding: "4px 10px", fontSize: 12 }} disabled={busy === `del:${s.id}`} onClick={() => void deleteScore(s.id)}>Delete</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 15, color: "var(--danger)" }}>Reset leaderboard</h3>
            <p className="muted" style={{ margin: "0 0 10px", fontSize: 13, lineHeight: 1.6 }}>Removes all score records and stats for <strong>{selected}</strong>. This cannot be undone. Type <strong>RESET</strong> to confirm.</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input className="input" value={confirmReset} onChange={(e) => setConfirmReset(e.target.value)} placeholder="Type RESET" style={{ maxWidth: 220 }} aria-label="Type RESET to confirm leaderboard reset" />
              <button type="button" className="btn btn-danger" disabled={busy === "reset" || confirmReset !== "RESET"} onClick={() => void resetLeaderboard()}>Reset leaderboard</button>
            </div>
          </div>
        </section>

        <p className="muted" style={{ fontSize: 12 }}><Link href="/admin" style={{ color: "var(--accent)" }}>← Back to admin</Link></p>
      </div>
    </AdminGuard>
  );
}
