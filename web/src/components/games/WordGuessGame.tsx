"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameShell, Modal, ResultModal, StatsModal, shareResult, type StatsView } from "./GameShell";
import { LeaderboardModal } from "./LeaderboardModal";
import { submitGameResult } from "../../lib/games-client";
import { useToast } from "../ui/ToastProvider";
import { getDateKeyIST, pickDailyIndex } from "../../lib/daily";
import { getGameRecord, getGameStats, recordGameResult, saveGameState } from "../../lib/game-storage";
import { WORD_GUESS_WORDS, WORD_LENGTH, MAX_GUESSES } from "../../config/word-guess";

type TileState = "correct" | "present" | "absent" | "empty" | "tbd";

type Persisted = {
  dateKey: string;
  guesses: string[];
  status: "playing" | "won" | "lost";
};

const GAME_ID = "word-guess";
const KEY_ROWS = ["qwertyuiop".split(""), "asdfghjkl".split(""), ["enter", ..."zxcvbnm".split(""), "back"]];

function evaluateGuess(guess: string, answer: string): TileState[] {
  const res: TileState[] = Array(WORD_LENGTH).fill("absent");
  const ans = answer.split("");
  // greens
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === ans[i]) { res[i] = "correct"; ans[i] = "#"; }
  }
  // yellows
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (res[i] === "correct") continue;
    const idx = ans.indexOf(guess[i]);
    if (idx !== -1) { res[i] = "present"; ans[idx] = "#"; }
  }
  return res;
}

function markerFor(state: TileState): string {
  // Accessibility: don't rely on colour alone.
  if (state === "correct") return "✓";
  if (state === "present") return "•";
  if (state === "absent") return "×";
  return "";
}

function stateLabel(state: TileState): string {
  if (state === "correct") return "correct";
  if (state === "present") return "present";
  if (state === "absent") return "absent";
  return "empty";
}

export function WordGuessGame() {
  const { showToast } = useToast();
  const [dateKey, setDateKey] = useState(() => getDateKeyIST());
  const answer = useMemo(() => {
    const idx = pickDailyIndex(dateKey, WORD_GUESS_WORDS.length, "word-guess");
    return WORD_GUESS_WORDS[idx];
  }, [dateKey]);

  const [guesses, setGuesses] = useState<string[]>([]);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [showHow, setShowHow] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const [stats, setStats] = useState(() => getGameStats(GAME_ID));
  const [revealRow, setRevealRow] = useState<number | null>(null);

  // Load persisted state
  useEffect(() => {
    const today = getDateKeyIST();
    setDateKey(today);
    const rec = getGameRecord(GAME_ID);
    const st = rec.state as Persisted | undefined;
    if (st && st.dateKey === today && Array.isArray(st.guesses)) {
      setGuesses(st.guesses.filter((g) => typeof g === "string"));
      const restoredStatus = st.status === "won" || st.status === "lost" ? st.status : "playing";
      setStatus(restoredStatus);
      if (restoredStatus !== "playing") {
        submittedRef.current = true;
        setShowResult(true);
      }
    } else {
      // new day or no state
      setGuesses([]);
      setStatus("playing");
      submittedRef.current = false;
    }
    setStats(getGameStats(GAME_ID));
    hydratedRef.current = true;
  }, []);

  // Persist
  useEffect(() => {
    if (!hydratedRef.current) return;
    const payload: Persisted = { dateKey, guesses, status };
    saveGameState(GAME_ID, payload);
  }, [dateKey, guesses, status]);

  const onKey = useCallback((key: string) => {
    if (status !== "playing") return;
    if (key === "enter") {
      if (current.length !== WORD_LENGTH) {
        showToast("Enter a 5-letter word.", "info");
        return;
      }
      if (!/^[a-zA-Z]{5}$/.test(current)) {
        showToast("Use letters only.", "info");
        return;
      }
      const guess = current.toLowerCase();
      const next = [...guesses, guess];
      setGuesses(next);
      setCurrent("");
      setRevealRow(next.length - 1);
      window.setTimeout(() => setRevealRow(null), 350);
      const won = guess === answer;
      const lost = !won && next.length >= MAX_GUESSES;
      if (won || lost) {
        const newStatus = won ? "won" : "lost";
        setStatus(newStatus);
        const newStats = recordGameResult({ gameId: GAME_ID, dateKey, won, daily: true });
        setStats(newStats);
        if (!submittedRef.current) {
          submittedRef.current = true;
          void submitGameResult({ gameId: GAME_ID, won, attempts: next.length, score: next.length, dailyDateKey: dateKey });
        }
        window.setTimeout(() => setShowResult(true), 700);
      }
      return;
    }
    if (key === "back" || key === "backspace") {
      setCurrent((c) => c.slice(0, -1));
      return;
    }
    if (/^[a-zA-Z]$/.test(key)) {
      setCurrent((c) => (c.length >= WORD_LENGTH ? c : c + key.toLowerCase()));
    }
  }, [status, current, guesses, answer, dateKey, showToast]);

  // Physical keyboard
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.key === "Enter") { e.preventDefault(); onKey("enter"); }
      else if (e.key === "Backspace") { e.preventDefault(); onKey("back"); }
      else if (/^[a-zA-Z]$/.test(e.key)) onKey(e.key.toLowerCase());
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKey]);

  // Pause/save on leave: state is already persisted on change; also persist on visibility change.
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden") {
        saveGameState(GAME_ID, { dateKey, guesses, status } satisfies Persisted);
      }
      if (document.visibilityState === "visible") {
        const today = getDateKeyIST();
        if (today !== dateKey) {
          // day rolled over while away
          submittedRef.current = false;
          setDateKey(today);
          setGuesses([]);
          setCurrent("");
          setStatus("playing");
          setShowResult(false);
        }
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [dateKey, guesses, status]);

  const keyStates = useMemo(() => {
    const map: Record<string, TileState> = {};
    for (const g of guesses) {
      const ev = evaluateGuess(g, answer);
      for (let i = 0; i < WORD_LENGTH; i++) {
        const ch = g[i];
        const s = ev[i];
        const prev = map[ch];
        if (prev === "correct") continue;
        if (prev === "present" && s === "absent") continue;
        map[ch] = s;
      }
    }
    return map;
  }, [guesses, answer]);

  function share() {
    const lines = guesses.map((g) => evaluateGuess(g, answer).map((s) => s === "correct" ? "🟩" : s === "present" ? "🟨" : "⬛").join(""));
    const title = `IEDC Word Guess ${dateKey}`;
    const score = status === "won" ? `${guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const text = `${title}\n${score}\n\n${lines.join("\n")}`;
    void shareResult(text, showToast);
  }

  const statsView: StatsView = {
    played: stats.played,
    wins: stats.wins,
    currentStreak: stats.currentStreak,
    bestStreak: stats.bestStreak,
  };

  const boardRows = Array.from({ length: MAX_GUESSES }, (_, r) => {
    const guess = guesses[r];
    const isCurrent = r === guesses.length && status === "playing";
    const letters = guess ? guess.split("") : isCurrent ? current.padEnd(WORD_LENGTH, " ").split("") : Array(WORD_LENGTH).fill(" ");
    const evals = guess ? evaluateGuess(guess, answer) : Array(WORD_LENGTH).fill(isCurrent ? "tbd" : "empty") as TileState[];
    return { letters, evals, isCurrent, reveal: revealRow === r };
  });

  const resultTitle = status === "won" ? "You got it!" : "Nice try";
  const resultMsg = status === "won"
    ? `You guessed the word in ${guesses.length} ${guesses.length === 1 ? "try" : "tries"}.`
    : `The word was "${answer.toUpperCase()}". A new puzzle arrives tomorrow.`;

  return (
    <GameShell
      title="Word Guess"
      status={<p className="muted" style={{ margin: 0, fontSize: 13 }}>Daily puzzle · {dateKey} (IST) · 5 letters, 6 tries</p>}
      onHowToPlay={() => setShowHow(true)}
      onStats={() => { setStats(getGameStats(GAME_ID)); setShowStats(true); }}
      onLeaderboard={() => setShowLeaderboard(true)}
    >
      <div className="card" style={{ padding: 16, display: "grid", gap: 16 }}>
        {/* Board */}
        <div role="grid" aria-label="Word guess board" style={{ display: "grid", gap: 8, justifyContent: "center" }}>
          {boardRows.map((row, r) => (
            <div key={r} role="row" style={{ display: "grid", gridTemplateColumns: `repeat(${WORD_LENGTH}, minmax(0, 56px))`, gap: 8 }}>
              {row.letters.map((ch, c) => {
                const st = row.evals[c] as TileState;
                const filled = ch.trim() !== "";
                const style = tileStyle(st, filled);
                return (
                  <div
                    key={c}
                    role="gridcell"
                    aria-label={`Row ${r + 1} letter ${c + 1}${filled ? `, ${ch.toUpperCase()}` : ", empty"}${st !== "empty" && st !== "tbd" ? `, ${stateLabel(st)}` : ""}`}
                    style={{
                      width: "100%",
                      aspectRatio: "1 / 1",
                      borderRadius: 10,
                      border: `1px solid ${style.border}`,
                      background: style.bg,
                      color: style.fg,
                      display: "grid",
                      placeItems: "center",
                      fontWeight: 800,
                      fontSize: 22,
                      textTransform: "uppercase",
                      position: "relative",
                      userSelect: "none",
                    }}
                  >
                    <span>{ch.trim()}</span>
                    {st !== "empty" && st !== "tbd" ? (
                      <span aria-hidden="true" style={{ position: "absolute", bottom: 3, right: 5, fontSize: 10, fontWeight: 700, opacity: 0.9 }}>
                        {markerFor(st)}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <p className="muted" style={{ margin: 0, fontSize: 12, textAlign: "center" }}>
          Markers: ✓ correct spot, • wrong spot, × not in word. Colours also shown.
        </p>

        {/* Keyboard */}
        <div style={{ display: "grid", gap: 8 }} aria-label="On-screen keyboard">
          {KEY_ROWS.map((row, ri) => (
            <div key={ri} style={{ display: "flex", gap: 6, justifyContent: "center" }}>
              {ri === 1 ? <div style={{ flex: 0.5 }} /> : null}
              {row.map((key) => {
                const kState = key.length === 1 ? keyStates[key] : undefined;
                const wide = key === "enter" || key === "back";
                const ks = keyStyle(kState);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onKey(key)}
                    aria-label={key === "back" ? "Backspace" : key === "enter" ? "Enter" : `Letter ${key.toUpperCase()}${kState ? `, ${stateLabel(kState)}` : ""}`}
                    style={{
                      minHeight: 48,
                      minWidth: wide ? 56 : 32,
                      padding: "8px 6px",
                      borderRadius: 10,
                      border: `1px solid ${ks.border}`,
                      background: ks.bg,
                      color: ks.fg,
                      fontWeight: 700,
                      fontSize: wide ? 12 : 14,
                      textTransform: "uppercase",
                      cursor: "pointer",
                      flex: wide ? 1.5 : 1,
                      maxWidth: wide ? 72 : 44,
                      touchAction: "manipulation",
                    }}
                  >
                    {key === "back" ? "⌫" : key}
                  </button>
                );
              })}
              {ri === 1 ? <div style={{ flex: 0.5 }} /> : null}
            </div>
          ))}
        </div>
      </div>

      <Modal title="How to play" open={showHow} onClose={() => setShowHow(false)}>
        <div style={{ display: "grid", gap: 10, fontSize: 14, lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}>Guess the <strong>5-letter word</strong> in 6 tries. A new puzzle appears every day (IST).</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Each guess must be 5 letters. Press Enter to submit.</li>
            <li><strong>✓ Green</strong>: correct letter in the correct spot.</li>
            <li><strong>• Amber</strong>: letter is in the word, wrong spot.</li>
            <li><strong>× Grey</strong>: letter is not in the word.</li>
          </ul>
          <p style={{ margin: 0 }} className="muted">Markers (✓ • ×) are shown so colour isn’t the only cue. Your progress is saved on this device.</p>
        </div>
      </Modal>

      <StatsModal open={showStats} onClose={() => setShowStats(false)} stats={statsView} title="Word Guess stats" />
      <LeaderboardModal gameId={GAME_ID} gameName="Word Guess" open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />

      <ResultModal
        open={showResult}
        onClose={() => setShowResult(false)}
        title={resultTitle}
        message={resultMsg}
        stats={statsView}
        shareText="share"
        onShare={share}
        onPlayAgain={status !== "playing" ? undefined : undefined}
        playAgainLabel="Close"
      >
        {status === "lost" ? (
          <div className="card" style={{ padding: 12, background: "var(--bg-soft)", textAlign: "center" }}>
            <span className="muted" style={{ fontSize: 12 }}>Answer</span>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 4, color: "var(--accent)" }}>{answer.toUpperCase()}</div>
          </div>
        ) : null}
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>Next puzzle arrives tomorrow (IST).</p>
      </ResultModal>
    </GameShell>
  );
}

function tileStyle(state: TileState, filled: boolean): { bg: string; border: string; fg: string } {
  switch (state) {
    case "correct":
      return { bg: "var(--success)", border: "var(--success)", fg: "#fff" };
    case "present":
      return { bg: "var(--warning)", border: "var(--warning)", fg: "#fff" };
    case "absent":
      return { bg: "var(--surface-muted)", border: "var(--border-strong)", fg: "var(--text-muted)" };
    case "tbd":
      return { bg: "var(--surface)", border: filled ? "var(--accent)" : "var(--border-strong)", fg: "var(--text)" };
    default:
      return { bg: "var(--surface)", border: "var(--border)", fg: "var(--text)" };
  }
}

function keyStyle(state?: TileState): { bg: string; border: string; fg: string } {
  switch (state) {
    case "correct": return { bg: "var(--success)", border: "var(--success)", fg: "#fff" };
    case "present": return { bg: "var(--warning)", border: "var(--warning)", fg: "#fff" };
    case "absent": return { bg: "var(--surface-muted)", border: "var(--border)", fg: "var(--text-muted)" };
    default: return { bg: "var(--bg-soft)", border: "var(--border)", fg: "var(--text)" };
  }
}
