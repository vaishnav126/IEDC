"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameShell, Modal, ResultModal, StatsModal, formatMs, shareResult, type StatsView } from "./GameShell";
import { LeaderboardModal } from "./LeaderboardModal";
import { submitGameResult } from "../../lib/games-client";
import { useToast } from "../ui/ToastProvider";
import { getDateKeyIST } from "../../lib/daily";
import { getGameRecord, getGameStats, recordGameResult, saveGameState } from "../../lib/game-storage";
import { getDailySudoku, findConflicts, isSolved, SIZE, BOX_R, BOX_C } from "../../lib/games/sudoku";

const GAME_ID = "mini-sudoku";

type Persisted = {
  dateKey: string;
  puzzle: number[];
  solution: number[];
  grid: number[];
  notes: number[][]; // per cell list of notes
  status: "playing" | "won";
  elapsedMs: number;
};

function emptyNotes(): number[][] {
  return Array.from({ length: SIZE * SIZE }, () => []);
}

export function MiniSudokuGame() {
  const { showToast } = useToast();
  const [dateKey, setDateKey] = useState(() => getDateKeyIST());
  const daily = useMemo(() => getDailySudoku(dateKey), [dateKey]);

  const [puzzle, setPuzzle] = useState<number[]>(daily.puzzle);
  const [solution, setSolution] = useState<number[]>(daily.solution);
  const [grid, setGrid] = useState<number[]>(daily.puzzle);
  const [notes, setNotes] = useState<number[][]>(emptyNotes());
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [status, setStatus] = useState<"playing" | "won">("playing");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(true);
  const [showHow, setShowHow] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const elapsedRef = useRef(0);
  const startTimeRef = useRef<number | null>(null);
  const resultTimerRef = useRef<number | null>(null);
  const [stats, setStats] = useState(() => getGameStats(GAME_ID));
  const historyRef = useRef<Array<{ grid: number[]; notes: number[][] }>>([]);

  // load
  useEffect(() => {
    const today = getDateKeyIST();
    setDateKey(today);
    const d = getDailySudoku(today);
    const rec = getGameRecord(GAME_ID);
    const st = rec.state as Persisted | undefined;
    if (st && st.dateKey === today && Array.isArray(st.grid) && Array.isArray(st.solution)) {
      setPuzzle(st.puzzle);
      setSolution(st.solution);
      setGrid(st.grid);
      setNotes(Array.isArray(st.notes) && st.notes.length === 36 ? st.notes : emptyNotes());
      const restoredStatus = st.status === "won" ? "won" : "playing";
      const restoredElapsed = typeof st.elapsedMs === "number" && Number.isFinite(st.elapsedMs) ? st.elapsedMs : 0;
      setStatus(restoredStatus);
      setElapsedMs(restoredElapsed);
      elapsedRef.current = restoredElapsed;
      setRunning(restoredStatus !== "won");
      if (restoredStatus === "won") {
        submittedRef.current = true;
        setShowResult(true);
      }
    } else {
      setPuzzle(d.puzzle);
      setSolution(d.solution);
      setGrid(d.puzzle.slice());
      setNotes(emptyNotes());
      setStatus("playing");
      setElapsedMs(0);
      elapsedRef.current = 0;
      setRunning(true);
      submittedRef.current = false;
    }
    setStats(getGameStats(GAME_ID));
    hydratedRef.current = true;
    return () => {
      if (resultTimerRef.current !== null) window.clearTimeout(resultTimerRef.current);
    };
  }, []);

  // persist
  useEffect(() => {
    if (!hydratedRef.current) return;
    const payload: Persisted = { dateKey, puzzle, solution, grid, notes, status, elapsedMs };
    saveGameState(GAME_ID, payload);
  }, [dateKey, puzzle, solution, grid, notes, status, elapsedMs]);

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

  // pause on hide
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden") {
        const curElapsed = startTimeRef.current !== null ? Date.now() - startTimeRef.current : elapsedRef.current;
        elapsedRef.current = curElapsed;
        setElapsedMs(curElapsed);
        setRunning(false);
        saveGameState(GAME_ID, { dateKey, puzzle, solution, grid, notes, status, elapsedMs: curElapsed } satisfies Persisted);
      } else if (document.visibilityState === "visible") {
        const today = getDateKeyIST();
        if (today !== dateKey) {
          const d = getDailySudoku(today);
          submittedRef.current = false;
          historyRef.current = [];
          elapsedRef.current = 0;
          setDateKey(today); setPuzzle(d.puzzle); setSolution(d.solution);
          setGrid(d.puzzle.slice()); setNotes(emptyNotes()); setStatus("playing"); setElapsedMs(0); setRunning(true); setShowResult(false);
        } else if (status === "playing") {
          setRunning(true);
        }
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [dateKey, puzzle, solution, grid, notes, status]);

  const conflicts = useMemo(() => findConflicts(grid), [grid]);
  const given = useMemo(() => puzzle.map((v) => v !== 0), [puzzle]);

  function pushHistory() {
    historyRef.current.push({ grid: grid.slice(), notes: notes.map((n) => n.slice()) });
    if (historyRef.current.length > 100) historyRef.current.shift();
  }

  function undo() {
    const prev = historyRef.current.pop();
    if (!prev) return;
    setGrid(prev.grid);
    setNotes(prev.notes);
  }

  function setCellValue(val: number) {
    if (selected === null) { showToast("Select a cell first.", "info"); return; }
    if (given[selected]) return;
    if (status !== "playing") return;
    pushHistory();
    if (notesMode && val !== 0) {
      setNotes((prev) => {
        const next = prev.map((n) => n.slice());
        const has = next[selected].includes(val);
        next[selected] = has ? next[selected].filter((x) => x !== val) : [...next[selected], val].sort();
        return next;
      });
      // don't change value in notes mode
      return;
    }
    const nextGrid = grid.slice();
    nextGrid[selected] = val;
    const nextNotes = notes.map((n) => n.slice());
    nextNotes[selected] = [];
    if (val !== 0) {
      const row = Math.floor(selected / SIZE);
      const col = selected % SIZE;
      const peers = new Set<number>();
      for (let c = 0; c < SIZE; c++) peers.add(row * SIZE + c);
      for (let r = 0; r < SIZE; r++) peers.add(r * SIZE + col);
      const br = Math.floor(row / BOX_R) * BOX_R;
      const bc = Math.floor(col / BOX_C) * BOX_C;
      for (let r = br; r < br + BOX_R; r++) for (let c = bc; c < bc + BOX_C; c++) peers.add(r * SIZE + c);
      for (const p of peers) nextNotes[p] = nextNotes[p].filter((x) => x !== val);
    }
    setGrid(nextGrid);
    setNotes(nextNotes);
    if (isSolved(nextGrid, solution)) {
      const finalTimeMs = Math.max(0, Math.round(startTimeRef.current !== null ? Date.now() - startTimeRef.current : elapsedRef.current));
      elapsedRef.current = finalTimeMs;
      setElapsedMs(finalTimeMs);
      setStatus("won");
      setRunning(false);
      const newStats = recordGameResult({ gameId: GAME_ID, dateKey, won: true, timeMs: finalTimeMs, daily: true });
      setStats(newStats);
      if (!submittedRef.current) {
        submittedRef.current = true;
        void submitGameResult({ gameId: GAME_ID, won: true, timeMs: finalTimeMs, dailyDateKey: dateKey });
      }
      if (resultTimerRef.current !== null) window.clearTimeout(resultTimerRef.current);
      resultTimerRef.current = window.setTimeout(() => setShowResult(true), 400);
    }
  }

  function checkBoard() {
    if (conflicts.size > 0) {
      showToast(`There are ${conflicts.size} conflicting cells.`, "error");
      return;
    }
    const empty = grid.filter((v) => v === 0).length;
    if (empty > 0) {
      showToast(`No conflicts so far. ${empty} cells left.`, "info");
      return;
    }
    if (isSolved(grid, solution)) {
      showToast("Solved!", "success");
    } else {
      showToast("Something isn't right. Check conflicts.", "error");
    }
  }

  function resetBoard() {
    if (status === "won") {
      showToast("Today's puzzle is already solved. A new one arrives tomorrow (IST).", "info");
      return;
    }
    historyRef.current = [];
    elapsedRef.current = 0;
    setGrid(puzzle.slice());
    setNotes(emptyNotes());
    setStatus("playing");
    setElapsedMs(0);
    setRunning(true);
    setShowResult(false);
  }

  // keyboard
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.key >= "1" && e.key <= "6") { setCellValue(Number(e.key)); return; }
      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { setCellValue(0); return; }
      if (e.key === "n") { setNotesMode((v) => !v); return; }
      if (e.key === "z") { undo(); return; }
      if (selected === null) return;
      const row = Math.floor(selected / SIZE);
      const col = selected % SIZE;
      if (e.key === "ArrowUp") { e.preventDefault(); setSelected(((row + SIZE - 1) % SIZE) * SIZE + col); }
      if (e.key === "ArrowDown") { e.preventDefault(); setSelected(((row + 1) % SIZE) * SIZE + col); }
      if (e.key === "ArrowLeft") { e.preventDefault(); setSelected(row * SIZE + ((col + SIZE - 1) % SIZE)); }
      if (e.key === "ArrowRight") { e.preventDefault(); setSelected(row * SIZE + ((col + 1) % SIZE)); }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function share() {
    const text = `IEDC Mini Sudoku ${dateKey}\n${status === "won" ? `Solved in ${formatMs(elapsedMs)}` : "In progress"}\n6x6 daily puzzle`;
    void shareResult(text, showToast);
  }

  const statsView: StatsView = {
    played: stats.played, wins: stats.wins, currentStreak: stats.currentStreak, bestStreak: stats.bestStreak,
    bestTimeMs: stats.bestTimeMs, timeLabel: "Best time",
  };

  return (
    <GameShell
      title="Mini Sudoku"
      status={<p className="muted" style={{ margin: 0, fontSize: 13 }}>Daily puzzle · {dateKey} (IST) · 6×6 · {formatMs(elapsedMs)}</p>}
      onHowToPlay={() => setShowHow(true)}
      onStats={() => { setStats(getGameStats(GAME_ID)); setShowStats(true); }}
      onLeaderboard={() => setShowLeaderboard(true)}
    >
      <div className="card" style={{ padding: 14, display: "grid", gap: 14 }}>
        <div style={{ overflowX: "auto" }}>
          <div role="grid" aria-label="Mini sudoku grid, 6 by 6" style={{ display: "grid", gridTemplateColumns: `repeat(${SIZE}, minmax(0, 52px))`, gap: 0, width: "fit-content", margin: "0 auto", border: "2px solid var(--border-strong)", borderRadius: 10, overflow: "hidden", background: "var(--border-strong)" }}>
            {grid.map((val, i) => {
              const row = Math.floor(i / SIZE);
              const col = i % SIZE;
              const isGiven = given[i];
              const isSelected = selected === i;
              const sameRowCol = selected !== null && (Math.floor(selected / SIZE) === row || selected % SIZE === col);
              const sameBox = selected !== null && Math.floor(Math.floor(selected / SIZE) / BOX_R) === Math.floor(row / BOX_R) && Math.floor((selected % SIZE) / BOX_C) === Math.floor(col / BOX_C);
              const conflict = conflicts.has(i);
              const borderRight = col === SIZE - 1 ? "0" : col % BOX_C === BOX_C - 1 ? "2px solid var(--border-strong)" : "1px solid var(--border)";
              const borderBottom = row === SIZE - 1 ? "0" : row % BOX_R === BOX_R - 1 ? "2px solid var(--border-strong)" : "1px solid var(--border)";
              const bg = isSelected ? "var(--accent-soft)" : conflict ? "color-mix(in srgb, var(--danger) 12%, var(--surface))" : (sameRowCol || sameBox) ? "var(--bg-soft)" : "var(--surface)";
              const fg = conflict ? "var(--danger)" : isGiven ? "var(--text)" : "var(--accent)";
              return (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  aria-label={`Row ${row + 1} column ${col + 1}${val ? `, value ${val}` : ", empty"}${isGiven ? ", given" : ""}${conflict ? ", conflict" : ""}`}
                  aria-selected={isSelected}
                  onClick={() => setSelected(i)}
                  style={{
                    width: "min(52px, 14vw)", height: "min(52px, 14vw)", minWidth: 40, minHeight: 40,
                    display: "grid", placeItems: "center", padding: 0, margin: 0,
                    border: "none", borderRight, borderBottom,
                    background: bg, color: fg, cursor: "pointer",
                    fontWeight: isGiven ? 800 : 700, fontSize: 20,
                    position: "relative",
                    outline: isSelected ? "2px solid var(--accent)" : "none",
                    outlineOffset: -2,
                  }}
                >
                  {val !== 0 ? val : (notes[i]?.length ? (
                    <span style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 0, width: "100%", height: "100%", padding: 2 }}>
                      {[1,2,3,4,5,6].map((n) => (
                        <span key={n} style={{ fontSize: 9, lineHeight: 1, display: "grid", placeItems: "center", color: "var(--text-muted)", fontWeight: 600 }}>
                          {notes[i].includes(n) ? n : ""}
                        </span>
                      ))}
                    </span>
                  ) : null)}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {[1,2,3,4,5,6].map((n) => (
            <button key={n} type="button" className="btn" onClick={() => setCellValue(n)} aria-label={`Enter ${n}${notesMode ? " as note" : ""}`} style={{ minWidth: 48, minHeight: 48, fontSize: 18, fontWeight: 800 }}>
              {n}
            </button>
          ))}
          <button type="button" className="btn btn-ghost" onClick={() => setCellValue(0)} aria-label="Erase cell" style={{ minWidth: 48, minHeight: 48 }}>
            Erase
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          <button type="button" className={`btn ${notesMode ? "btn-primary" : "btn-ghost"}`} onClick={() => setNotesMode((v) => !v)} aria-pressed={notesMode} aria-label="Toggle notes mode" style={{ minHeight: 44 }}>
            Notes {notesMode ? "ON" : "OFF"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={undo} aria-label="Undo" style={{ minHeight: 44 }}>Undo</button>
          <button type="button" className="btn btn-ghost" onClick={checkBoard} aria-label="Check board" style={{ minHeight: 44 }}>Check</button>
          <button type="button" className="btn btn-ghost" onClick={resetBoard} aria-label="Reset puzzle" disabled={status === "won"} style={{ minHeight: 44 }}>Reset</button>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: 12, textAlign: "center" }}>
          Fill every row, column, and 2×3 box with 1-6. Conflicts are highlighted. Notes mode lets you pencil candidates.
        </p>
      </div>

      <Modal title="How to play" open={showHow} onClose={() => setShowHow(false)}>
        <div style={{ display: "grid", gap: 10, fontSize: 14, lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}>Fill the 6×6 grid so each <strong>row</strong>, each <strong>column</strong>, and each <strong>2×3 box</strong> contains the numbers 1-6 exactly once.</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Tap a cell, then tap a number. Use Erase to clear.</li>
            <li><strong>Notes</strong> mode lets you pencil in small candidates.</li>
            <li>Conflicts show in red. Use Check to see progress.</li>
            <li>Undo reverses your last change.</li>
          </ul>
          <p className="muted" style={{ margin: 0 }}>A new puzzle appears every day (IST). Your progress is saved on this device.</p>
        </div>
      </Modal>

      <StatsModal open={showStats} onClose={() => setShowStats(false)} stats={statsView} title="Mini Sudoku stats" />
      <LeaderboardModal gameId={GAME_ID} gameName="Mini Sudoku" open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />

      <ResultModal
        open={showResult}
        onClose={() => setShowResult(false)}
        title="Puzzle solved!"
        message={`You solved today's Mini Sudoku in ${formatMs(elapsedMs)}.`}
        stats={statsView}
        shareText="share"
        onShare={share}
      >
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>Next puzzle arrives tomorrow (IST).</p>
      </ResultModal>
    </GameShell>
  );
}
