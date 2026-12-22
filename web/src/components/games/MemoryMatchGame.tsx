"use client";

import { useEffect, useRef, useState } from "react";
import { GameShell, Modal, ResultModal, StatsModal, formatMs, shareResult, type StatsView } from "./GameShell";
import { LeaderboardModal } from "./LeaderboardModal";
import { submitGameResult } from "../../lib/games-client";
import { useToast } from "../ui/ToastProvider";
import { getDateKeyIST } from "../../lib/daily";
import { getGameRecord, getGameStats, recordGameResult, saveGameState } from "../../lib/game-storage";

const GAME_ID = "memory-match";

type Difficulty = "easy" | "medium" | "hard";
const DIFFS: Record<Difficulty, { label: string; cols: number; rows: number; pairs: number }> = {
  easy: { label: "Easy (4×3)", cols: 4, rows: 3, pairs: 6 },
  medium: { label: "Medium (4×4)", cols: 4, rows: 4, pairs: 8 },
  hard: { label: "Hard (6×4)", cols: 6, rows: 4, pairs: 12 },
};

type CardDef = { key: string; label: string; glyph: string };

const ICONS: CardDef[] = [
  { key: "bulb", label: "Bulb", glyph: "💡" },
  { key: "chip", label: "Chip", glyph: "🖥️" },
  { key: "rocket", label: "Rocket", glyph: "🚀" },
  { key: "gear", label: "Gear", glyph: "⚙️" },
  { key: "bolt", label: "Bolt", glyph: "⚡" },
  { key: "battery", label: "Battery", glyph: "🔋" },
  { key: "wrench", label: "Wrench", glyph: "🔧" },
  { key: "satellite", label: "Satellite", glyph: "📡" },
  { key: "magnet", label: "Magnet", glyph: "🧲" },
  { key: "robot", label: "Robot", glyph: "🤖" },
  { key: "microscope", label: "Microscope", glyph: "🔬" },
  { key: "phone", label: "Phone", glyph: "📱" },
];

type CardState = { id: number; iconKey: string; faceUp: boolean; matched: boolean };

type Persisted = {
  difficulty: Difficulty;
  cards: CardState[];
  moves: number;
  elapsedMs: number;
  status: "playing" | "won";
  started: boolean;
};

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeDeck(diff: Difficulty): CardState[] {
  const { pairs } = DIFFS[diff];
  const chosen = ICONS.slice(0, pairs);
  const deck: CardState[] = [];
  chosen.forEach((icon, idx) => {
    deck.push({ id: idx * 2, iconKey: icon.key, faceUp: false, matched: false });
    deck.push({ id: idx * 2 + 1, iconKey: icon.key, faceUp: false, matched: false });
  });
  return shuffle(deck).map((c, i) => ({ ...c, id: i }));
}

function bestKey(diff: Difficulty) { return `best_${diff}`; }

type BestScore = { timeMs: number; moves: number };

function readBestScore(diff: Difficulty): BestScore | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem("iedc_games_v1");
    const store = raw ? JSON.parse(raw) : null;
    const value = store?.games?.[GAME_ID]?.meta?.[bestKey(diff)] as BestScore | undefined;
    if (value && typeof value.timeMs === "number" && typeof value.moves === "number") return value;
    return undefined;
  } catch {
    return undefined;
  }
}

function nowMs(): number {
  return Date.now();
}

export function MemoryMatchGame() {
  const { showToast } = useToast();
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [cards, setCards] = useState<CardState[]>(() => makeDeck("easy"));
  const [moves, setMoves] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<"playing" | "won">("playing");
  const [showHow, setShowHow] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const elapsedRef = useRef(0);
  const startTimeRef = useRef<number | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const resultTimerRef = useRef<number | null>(null);
  const [stats, setStats] = useState(() => getGameStats(GAME_ID));
  const [dateKey] = useState(() => getDateKeyIST());
  const lockRef = useRef(false);
  const [flipped, setFlipped] = useState<number[]>([]); // card ids face-up but not matched
  const [bestForDiff, setBestForDiff] = useState<BestScore | undefined>(undefined);

  // load persisted (deferred a tick so state restoration happens after mount, avoiding sync setState in effect)
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const rec = getGameRecord(GAME_ID);
      const st = rec.state as Persisted | undefined;
      if (st && st.cards && Array.isArray(st.cards) && st.difficulty && DIFFS[st.difficulty]) {
        setDifficulty(st.difficulty);
        const restoredCards = st.cards.map((c) => (c.matched ? c : { ...c, faceUp: false }));
        setCards(restoredCards);
        setMoves(st.moves || 0);
        const restoredElapsed = typeof st.elapsedMs === "number" && Number.isFinite(st.elapsedMs) ? st.elapsedMs : 0;
        setElapsedMs(restoredElapsed);
        elapsedRef.current = restoredElapsed;
        const restoredStatus = st.status === "won" ? "won" : "playing";
        setStatus(restoredStatus);
        setStarted(!!st.started);
        setRunning(restoredStatus !== "won" && !!st.started);
        setFlipped([]);
        setBestForDiff(readBestScore(st.difficulty));
        if (restoredStatus === "won") {
          submittedRef.current = true;
          setShowResult(true);
        }
      } else {
        setBestForDiff(readBestScore("easy"));
      }
      setStats(getGameStats(GAME_ID));
      hydratedRef.current = true;
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
      if (resultTimerRef.current !== null) window.clearTimeout(resultTimerRef.current);
    };
  }, []);

  // persist
  useEffect(() => {
    if (!hydratedRef.current || cards.length === 0) return;
    const payload: Persisted = { difficulty, cards, moves, elapsedMs, status, started };
    saveGameState(GAME_ID, payload);
  }, [difficulty, cards, moves, elapsedMs, status, started]);

  // timer (does not reset interval on every tick)
  useEffect(() => {
    if (!running || status !== "playing") {
      startTimeRef.current = null;
      return;
    }
    startTimeRef.current = Date.now() - elapsedRef.current;
    const id = window.setInterval(() => {
      if (startTimeRef.current === null) return;
      const next = Date.now() - startTimeRef.current;
      elapsedRef.current = next;
      setElapsedMs(next);
    }, 1000);
    return () => {
      if (startTimeRef.current !== null) {
        elapsedRef.current = Date.now() - startTimeRef.current;
        startTimeRef.current = null;
      }
      window.clearInterval(id);
    };
  }, [running, status]);

  // visibility pause/save
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden") {
        const curElapsed = startTimeRef.current !== null ? Date.now() - startTimeRef.current : elapsedRef.current;
        elapsedRef.current = curElapsed;
        setElapsedMs(curElapsed);
        setRunning(false);
        saveGameState(GAME_ID, { difficulty, cards, moves, elapsedMs: curElapsed, status, started } satisfies Persisted);
      } else if (document.visibilityState === "visible") {
        if (status === "playing" && started) setRunning(true);
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [difficulty, cards, moves, status, started]);

  function startNewGame(diff: Difficulty = difficulty) {
    if (flipTimerRef.current !== null) { window.clearTimeout(flipTimerRef.current); flipTimerRef.current = null; }
    if (resultTimerRef.current !== null) { window.clearTimeout(resultTimerRef.current); resultTimerRef.current = null; }
    submittedRef.current = false;
    lockRef.current = false;
    elapsedRef.current = 0;
    startTimeRef.current = null;
    setDifficulty(diff);
    setCards(makeDeck(diff));
    setMoves(0);
    setElapsedMs(0);
    setRunning(false);
    setStarted(false);
    setStatus("playing");
    setFlipped([]);
    setShowResult(false);
    setBestForDiff(readBestScore(diff));
  }

  function onFlip(cardId: number) {
    if (status !== "playing" || lockRef.current) return;
    const card = cards.find((c) => c.id === cardId);
    if (!card || card.faceUp || card.matched) return;
    if (!started) { setStarted(true); setRunning(true); }

    const nextFlipped = [...flipped, cardId];
    const nextCards = cards.map((c) => (c.id === cardId ? { ...c, faceUp: true } : c));
    setCards(nextCards);
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [aId, bId] = nextFlipped;
      const a = nextCards.find((c) => c.id === aId);
      const b = nextCards.find((c) => c.id === bId);
      if (a && b && a.iconKey === b.iconKey) {
        // match
        const matchedCards = nextCards.map((c) => (c.id === aId || c.id === bId ? { ...c, matched: true, faceUp: true } : c));
        setCards(matchedCards);
        setFlipped([]);
        if (matchedCards.every((c) => c.matched)) {
          const finalTime = Math.max(0, Math.round(startTimeRef.current !== null ? nowMs() - startTimeRef.current : elapsedRef.current));
          elapsedRef.current = finalTime;
          setElapsedMs(finalTime);
          setStatus("won");
          setRunning(false);
          const finalMoves = moves + 1;
          const curDiff = DIFFS[difficulty];
          // record per-difficulty best in meta via score/time; also global stats
          const newStats = recordGameResult({ gameId: GAME_ID, dateKey, won: true, timeMs: finalTime, daily: false });
          if (!submittedRef.current) {
            submittedRef.current = true;
            void submitGameResult({ gameId: GAME_ID, won: true, timeMs: finalTime, moves: finalMoves, mode: difficulty, size: `${curDiff.cols}x${curDiff.rows}` });
          }
          // store per-difficulty best in localStorage manually
          try {
            const raw = localStorage.getItem("iedc_games_v1");
            const store = raw ? JSON.parse(raw) : null;
            if (store?.games?.[GAME_ID]) {
              const meta = store.games[GAME_ID].meta || {};
              const prev = meta[bestKey(difficulty)];
              const better = !prev || finalTime < prev.timeMs || (finalTime === prev.timeMs && finalMoves < prev.moves);
              if (better) meta[bestKey(difficulty)] = { timeMs: finalTime, moves: finalMoves };
              store.games[GAME_ID].meta = meta;
              localStorage.setItem("iedc_games_v1", JSON.stringify(store));
            }
          } catch { /* ignore */ }
          setBestForDiff(readBestScore(difficulty));
          setStats(newStats);
          if (resultTimerRef.current !== null) window.clearTimeout(resultTimerRef.current);
          resultTimerRef.current = window.setTimeout(() => setShowResult(true), 450);
        }
      } else {
        // no match - flip back after delay
        lockRef.current = true;
        if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = window.setTimeout(() => {
          flipTimerRef.current = null;
          setCards((cur) => cur.map((c) => (c.id === aId || c.id === bId ? { ...c, faceUp: false } : c)));
          setFlipped([]);
          lockRef.current = false;
        }, 750);
      }
    }
  }

  const diff = DIFFS[difficulty];

  const statsView: StatsView = {
    played: stats.played, wins: stats.wins, currentStreak: stats.currentStreak, bestStreak: stats.bestStreak,
    timeLabel: "Best time",
    extra: bestForDiff ? [
      { label: `Best (${diff.label})`, value: `${bestForDiff.moves} moves` },
      { label: `Time (${diff.label})`, value: formatMs(bestForDiff.timeMs) },
    ] : [],
  };

  const gridStyle = { display: "grid", gridTemplateColumns: `repeat(${diff.cols}, minmax(0, 1fr))`, gap: 8, maxWidth: diff.cols === 6 ? 520 : 420, margin: "0 auto" };

  return (
    <GameShell
      title="Memory Match"
      status={<p className="muted" style={{ margin: 0, fontSize: 13 }}>Moves: {moves} · Time: {formatMs(elapsedMs)} · {diff.label}</p>}
      onHowToPlay={() => setShowHow(true)}
      onStats={() => { setStats(getGameStats(GAME_ID)); setBestForDiff(readBestScore(difficulty)); setShowStats(true); }}
      onLeaderboard={() => setShowLeaderboard(true)}
    >
      <div className="card" style={{ padding: 14, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {(Object.keys(DIFFS) as Difficulty[]).map((d) => (
            <button key={d} type="button" className={`btn ${difficulty === d ? "btn-primary" : "btn-ghost"}`} onClick={() => startNewGame(d)} aria-pressed={difficulty === d} style={{ minHeight: 40, padding: "8px 12px" }}>
              {DIFFS[d].label}
            </button>
          ))}
        </div>

        <div style={gridStyle} aria-label="Memory cards grid" role="grid">
          {cards.map((card) => {
            const icon = ICONS.find((i) => i.key === card.iconKey);
            const faceUp = card.faceUp || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onFlip(card.id)}
                aria-label={faceUp ? `${icon?.label || "Card"}${card.matched ? ", matched" : ", face up"}` : "Face-down card"}
                aria-pressed={faceUp}
                disabled={card.matched}
                style={{
                  aspectRatio: "3 / 4",
                  minHeight: 64,
                  borderRadius: 12,
                  border: `1px solid ${card.matched ? "color-mix(in srgb, var(--success) 30%, var(--border))" : faceUp ? "color-mix(in srgb, var(--accent) 25%, var(--border))" : "var(--border)"}`,
                  background: card.matched ? "color-mix(in srgb, var(--success) 10%, var(--surface))" : faceUp ? "var(--accent-soft)" : "var(--surface-muted)",
                  cursor: card.matched ? "default" : "pointer",
                  display: "grid",
                  placeItems: "center",
                  fontSize: 28,
                  padding: 0,
                  touchAction: "manipulation",
                }}
              >
                {faceUp ? <span aria-hidden="true">{icon?.glyph}</span> : <span aria-hidden="true" style={{ fontSize: 18, color: "var(--text-muted)", fontWeight: 700 }}>?</span>}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          <button type="button" className="btn btn-ghost" onClick={() => startNewGame(difficulty)} style={{ minHeight: 44 }}>Restart</button>
        </div>
      </div>

      <Modal title="How to play" open={showHow} onClose={() => setShowHow(false)}>
        <div style={{ display: "grid", gap: 10, fontSize: 14, lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}>Flip two cards at a time to find matching pairs.</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>If the cards match, they stay face up.</li>
            <li>If not, they flip back.</li>
            <li>Finish all pairs in the fewest moves and fastest time.</li>
            <li>Pick a difficulty: Easy (4×3), Medium (4×4), Hard (6×4).</li>
          </ul>
          <p className="muted" style={{ margin: 0 }}>Your progress is saved on this device.</p>
        </div>
      </Modal>

      <StatsModal open={showStats} onClose={() => setShowStats(false)} stats={statsView} title="Memory Match stats" />
      <LeaderboardModal gameId={GAME_ID} gameName="Memory Match" open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />
      <ResultModal
        open={showResult}
        onClose={() => setShowResult(false)}
        title="All matched!"
        message={`You finished ${diff.label} in ${moves} moves and ${formatMs(elapsedMs)}.`}
        stats={statsView}
        onPlayAgain={() => startNewGame(difficulty)}
        shareText="share"
        onShare={() => { void shareResult(`IEDC Memory Match (${diff.label})\n${moves} moves · ${formatMs(elapsedMs)}`, showToast); }}
      />
    </GameShell>
  );
}
