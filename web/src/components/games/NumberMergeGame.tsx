"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GameShell, Modal, ResultModal, StatsModal, shareResult, type StatsView } from "./GameShell";
import { LeaderboardModal } from "./LeaderboardModal";
import { submitGameResult } from "../../lib/games-client";
import { useToast } from "../ui/ToastProvider";
import { getDateKeyIST } from "../../lib/daily";
import { getGameRecord, getGameStats, recordGameResult, saveGameState } from "../../lib/game-storage";
import {
  NUMBER_MERGE_SIZE as SIZE,
  type NumberMergeDir as Dir,
  type NumberMergeGrid as Grid,
  addRandomTile,
  canMove,
  createNewGame as newGame,
  emptyGrid,
  hasWon,
  maxTile,
  move,
} from "../../lib/games/number-merge";

const GAME_ID = "number-merge";

type Persisted = {
  grid: number[];
  score: number;
  best: number;
  over: boolean;
  won: boolean;
};

export function NumberMergeGame() {
  const { showToast } = useToast();
  const [grid, setGrid] = useState<Grid>(emptyGrid);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const [won, setWon] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const [stats, setStats] = useState(() => getGameStats(GAME_ID));
  const undoRef = useRef<Persisted | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const [dateKey] = useState(() => getDateKeyIST());

  // load
  useEffect(() => {
    const rec = getGameRecord(GAME_ID);
    const st = rec.state as Persisted | undefined;
    if (st && Array.isArray(st.grid) && st.grid.length === SIZE * SIZE) {
      setGrid(st.grid);
      setScore(typeof st.score === "number" ? st.score : 0);
      setBest(typeof st.best === "number" ? st.best : (getGameStats(GAME_ID).bestScore || 0));
      setOver(!!st.over);
      setWon(!!st.won);
      if (st.over) { setShowResult(true); submittedRef.current = true; }
    } else {
      setGrid(newGame());
      setScore(0);
      setBest(getGameStats(GAME_ID).bestScore || 0);
    }
    setStats(getGameStats(GAME_ID));
    hydratedRef.current = true;
  }, []);

  // persist
  useEffect(() => {
    if (!hydratedRef.current || grid.every((v) => v === 0)) return;
    saveGameState(GAME_ID, { grid, score, best, over, won } satisfies Persisted);
  }, [grid, score, best, over, won]);

  // visibility save
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden") {
        saveGameState(GAME_ID, { grid, score, best, over, won } satisfies Persisted);
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [grid, score, best, over, won]);

  const doMove = useCallback((dir: Dir) => {
    if (over) return;
    const res = move(grid, dir);
    if (!res.moved) return;
    undoRef.current = { grid: grid.slice(), score, best, over, won };
    const next = addRandomTile(res.grid);
    const nextScore = score + res.scoreGain;
    const nextBest = Math.max(best, nextScore);
    const nextWon = won || hasWon(next);
    const nextOver = !canMove(next);
    setGrid(next);
    setScore(nextScore);
    setBest(nextBest);
    setWon(nextWon);
    setOver(nextOver);
    if (nextWon && !won) showToast("You reached 2048! Keep going.", "success");
    if (nextOver) {
      const newStats = recordGameResult({ gameId: GAME_ID, dateKey, won: nextWon || maxTile(next) >= 2048, score: nextScore, daily: false });
      setStats(newStats);
      if (!submittedRef.current) {
        submittedRef.current = true;
        void submitGameResult({ gameId: GAME_ID, won: nextWon || maxTile(next) >= 2048, score: nextScore, mode: "4x4", size: "4x4" });
      }
      window.setTimeout(() => setShowResult(true), 350);
    }
  }, [grid, score, best, over, won, dateKey, showToast]);

  // keyboard
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const map: Record<string, Dir> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
      const dir = map[e.key];
      if (!dir) return;
      e.preventDefault();
      doMove(dir);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [doMove]);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const start = touchRef.current;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    touchRef.current = null;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;
    if (absX > absY) doMove(dx > 0 ? "right" : "left");
    else doMove(dy > 0 ? "down" : "up");
  }

  function undo() {
    const prev = undoRef.current;
    if (!prev) { showToast("Nothing to undo.", "info"); return; }
    setGrid(prev.grid); setScore(prev.score); setOver(prev.over); setWon(prev.won);
    undoRef.current = null;
  }

  function restart() {
    submittedRef.current = false;
    undoRef.current = null;
    setGrid(newGame());
    setScore(0);
    setOver(false);
    setWon(false);
    setShowResult(false);
    setBest((b) => Math.max(b, getGameStats(GAME_ID).bestScore || 0));
  }

  const statsView: StatsView = {
    played: stats.played, wins: stats.wins, currentStreak: stats.currentStreak, bestStreak: stats.bestStreak,
    bestScore: Math.max(stats.bestScore || 0, best), scoreLabel: "Best score",
  };

  return (
    <GameShell
      title="Number Merge"
      status={<div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <ScoreBox label="Score" value={score} />
        <ScoreBox label="Best" value={Math.max(best, stats.bestScore || 0)} />
      </div>}
      onHowToPlay={() => setShowHow(true)}
      onStats={() => { setStats(getGameStats(GAME_ID)); setShowStats(true); }}
      onLeaderboard={() => setShowLeaderboard(true)}
      rightSlot={<button type="button" className="btn btn-ghost" onClick={undo} aria-label="Undo last move" style={{ minHeight: 40, padding: "8px 10px" }}>Undo</button>}
    >
      <div className="card" style={{ padding: 14, display: "grid", gap: 14 }}>
        <div
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          style={{ touchAction: "none", userSelect: "none" }}
          aria-label="Number Merge board. Use arrow keys or swipe to move tiles."
          role="application"
        >
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))`, gap: 8, maxWidth: 360, margin: "0 auto", background: "var(--surface-muted)", padding: 8, borderRadius: 16, border: "1px solid var(--border)" }}>
            {grid.map((v, i) => (
              <div
                key={i}
                aria-label={v ? `Tile ${v}` : "Empty"}
                style={{
                  aspectRatio: "1 / 1",
                  borderRadius: 12,
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 800,
                  fontSize: v >= 1024 ? 20 : v >= 128 ? 24 : 28,
                  background: tileBg(v),
                  color: tileFg(v),
                  border: "1px solid " + (v ? "transparent" : "var(--border)"),
                  transition: "background-color 100ms ease",
                }}
              >
                {v || ""}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={restart} style={{ minHeight: 44 }}>New game</button>
        </div>

        <div className="muted" style={{ fontSize: 12, textAlign: "center", lineHeight: 1.7 }}>
          Use arrow keys or swipe to slide tiles. Merge equal numbers. Reach 2048 to win.
        </div>

        {/* On-screen dpad for accessibility */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 52px)", gap: 6, justifyContent: "center" }} aria-label="Direction controls">
          <div />
          <button type="button" className="btn" onClick={() => doMove("up")} aria-label="Move up" style={{ minHeight: 48 }}>↑</button>
          <div />
          <button type="button" className="btn" onClick={() => doMove("left")} aria-label="Move left" style={{ minHeight: 48 }}>←</button>
          <button type="button" className="btn" onClick={() => doMove("down")} aria-label="Move down" style={{ minHeight: 48 }}>↓</button>
          <button type="button" className="btn" onClick={() => doMove("right")} aria-label="Move right" style={{ minHeight: 48 }}>→</button>
        </div>
      </div>

      <Modal title="How to play" open={showHow} onClose={() => setShowHow(false)}>
        <div style={{ display: "grid", gap: 10, fontSize: 14, lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}>Slide tiles with arrow keys, swipe, or the on-screen arrows.</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>When two tiles with the same number touch, they merge into one.</li>
            <li>After each move, a new tile appears.</li>
            <li>Reach <strong>2048</strong> to win. Keep going for a higher score.</li>
            <li>You can undo one move.</li>
          </ul>
          <p className="muted" style={{ margin: 0 }}>Your game is saved on this device.</p>
        </div>
      </Modal>

      <StatsModal open={showStats} onClose={() => setShowStats(false)} stats={statsView} title="Number Merge stats" />
      <LeaderboardModal gameId={GAME_ID} gameName="Number Merge" open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />
      <ResultModal
        open={showResult}
        onClose={() => setShowResult(false)}
        title={won ? "You reached 2048!" : "Game over"}
        message={`Score: ${score}. Best: ${Math.max(best, stats.bestScore || 0)}.`}
        stats={statsView}
        onPlayAgain={restart}
        shareText="share"
        onShare={() => { void shareResult(`IEDC Number Merge\nScore: ${score} (Best: ${Math.max(best, stats.bestScore || 0)})\n${won ? "Reached 2048!" : ""}`.trim(), showToast); }}
      />
    </GameShell>
  );
}

function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="card" style={{ padding: "8px 14px", minWidth: 84, textAlign: "center", background: "var(--bg-soft)" }}>
      <div className="muted" style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: "var(--accent)" }}>{value}</div>
    </div>
  );
}

function tileBg(v: number): string {
  if (v === 0) return "var(--surface)";
  const map: Record<number, string> = {
    2: "var(--bg-soft)", 4: "var(--accent-soft)", 8: "color-mix(in srgb, var(--accent) 18%, var(--surface))",
    16: "color-mix(in srgb, var(--accent) 28%, var(--surface))", 32: "color-mix(in srgb, var(--accent) 42%, var(--surface))",
    64: "color-mix(in srgb, var(--accent) 58%, var(--surface))", 128: "var(--accent)", 256: "var(--accent)",
    512: "var(--accent-hover)", 1024: "var(--accent-hover)", 2048: "var(--ember-700, var(--accent-hover))",
  };
  return map[v] || "var(--accent-hover)";
}
function tileFg(v: number): string {
  if (v === 0) return "transparent";
  if (v <= 8) return "var(--text)";
  if (v <= 64) return "var(--text)";
  return "var(--accent-contrast)";
}
