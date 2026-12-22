"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GameShell, Modal, ResultModal, StatsModal, shareResult, type StatsView } from "./GameShell";
import { LeaderboardModal } from "./LeaderboardModal";
import { submitGameResult } from "../../lib/games-client";
import { useToast } from "../ui/ToastProvider";
import { getDateKeyIST } from "../../lib/daily";
import { getGameRecord, getGameStats, recordGameResult, saveGameState } from "../../lib/game-storage";
import { LOGIC_LEVELS, evaluateCircuit, type LogicLevel, type GateType } from "../../config/logic-gates";

const GAME_ID = "logic-gates";
const EMPTY_INPUTS: Record<string, 0 | 1> = {};

type Persisted = {
  levelIndex: number;
  completed: string[]; // level ids
  inputsByLevel: Record<string, Record<string, 0 | 1>>;
  choicesByLevel: Record<string, GateType>;
};

export function LogicGatesGame() {
  const { showToast } = useToast();
  const [levelIndex, setLevelIndex] = useState(0);
  const [completed, setCompleted] = useState<string[]>([]);
  const [inputsByLevel, setInputsByLevel] = useState<Record<string, Record<string, 0 | 1>>>({});
  const [choicesByLevel, setChoicesByLevel] = useState<Record<string, GateType>>({});
  const [showHow, setShowHow] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const [showHint, setShowHint] = useState(false);
  const [showExplain, setShowExplain] = useState(false);
  const [stats, setStats] = useState(() => getGameStats(GAME_ID));
  const [dateKey] = useState(() => getDateKeyIST());

  const level: LogicLevel = LOGIC_LEVELS[levelIndex];

  // load (deferred a tick so state restoration happens after mount, avoiding sync setState in effect)
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const rec = getGameRecord(GAME_ID);
      const st = rec.state as Persisted | undefined;
      if (st) {
        if (typeof st.levelIndex === "number" && st.levelIndex >= 0 && st.levelIndex < LOGIC_LEVELS.length) setLevelIndex(st.levelIndex);
        if (Array.isArray(st.completed)) {
          const clean = st.completed.filter((x) => typeof x === "string");
          setCompleted(clean);
          if (clean.length === LOGIC_LEVELS.length) submittedRef.current = true;
        }
        if (st.inputsByLevel && typeof st.inputsByLevel === "object") setInputsByLevel(st.inputsByLevel);
        if (st.choicesByLevel && typeof st.choicesByLevel === "object") setChoicesByLevel(st.choicesByLevel);
      }
      setStats(getGameStats(GAME_ID));
      hydratedRef.current = true;
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // persist
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveGameState(GAME_ID, { levelIndex, completed, inputsByLevel, choicesByLevel } satisfies Persisted);
  }, [levelIndex, completed, inputsByLevel, choicesByLevel]);

  // save on hide
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden") {
        saveGameState(GAME_ID, { levelIndex, completed, inputsByLevel, choicesByLevel } satisfies Persisted);
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [levelIndex, completed, inputsByLevel, choicesByLevel]);

  const inputValues = useMemo(() => inputsByLevel[level.id] ?? EMPTY_INPUTS, [inputsByLevel, level.id]);
  const choiceValue = (choicesByLevel[level.id] as GateType | undefined) || (level.choice?.options[0] ?? undefined);

  const evalResult = useMemo(() => evaluateCircuit(level, inputValues, choiceValue), [level, inputValues, choiceValue]);
  const choiceCorrect = !level.choice || choiceValue === level.choice.answer;
  const solved = evalResult.output === level.target && choiceCorrect;

  function toggleInput(id: string) {
    const src = level.inputs.find((i) => i.id === id);
    if (!src || src.fixed !== undefined) return;
    setInputsByLevel((prev) => {
      const cur = prev[level.id] || {};
      const nextVal: 0 | 1 = cur[id] ? 0 : 1;
      return { ...prev, [level.id]: { ...cur, [id]: nextVal } };
    });
  }

  function setChoice(gateId: string, value: GateType) {
    setChoicesByLevel((prev) => ({ ...prev, [level.id]: value }));
  }

  function confirmLevel() {
    if (!solved) {
      if (level.choice && !choiceCorrect && evalResult.output === level.target) {
        showToast("That gate can light the bulb for this input, but it is not the intended gate. Try another choice.", "info");
        return;
      }
      showToast(`Output is ${evalResult.output}, but target is ${level.target}. Adjust the inputs${level.choice ? " or gate choice" : ""}.`, "info");
      return;
    }
    if (!completed.includes(level.id)) {
      const nextCompleted = [...completed, level.id];
      setCompleted(nextCompleted);
      if (nextCompleted.length === LOGIC_LEVELS.length) {
        const newStats = recordGameResult({ gameId: GAME_ID, dateKey, won: true, score: nextCompleted.length, daily: false });
        setStats(newStats);
        if (!submittedRef.current) {
          submittedRef.current = true;
          void submitGameResult({ gameId: GAME_ID, won: true, score: nextCompleted.length, level: nextCompleted.length, mode: "levels" });
        }
        setShowExplain(true);
        setShowResult(true);
        return;
      }
    }
    setShowExplain(true);
  }

  function nextLevel() {
    setShowExplain(false);
    setShowHint(false);
    if (levelIndex < LOGIC_LEVELS.length - 1) setLevelIndex(levelIndex + 1);
  }

  function prevLevel() {
    setShowExplain(false);
    setShowHint(false);
    if (levelIndex > 0) setLevelIndex(levelIndex - 1);
  }

  function resetProgress() {
    submittedRef.current = false;
    setLevelIndex(0);
    setCompleted([]);
    setInputsByLevel({});
    setChoicesByLevel({});
    setShowResult(false);
    setShowExplain(false);
  }

  const statsView: StatsView = {
    played: stats.played,
    wins: stats.wins,
    currentStreak: stats.currentStreak,
    bestStreak: stats.bestStreak,
    bestScore: stats.bestScore,
    scoreLabel: "Levels completed (best)",
    extra: [{ label: "Completed now", value: `${completed.length}/${LOGIC_LEVELS.length}` }],
  };

  // SVG layout
  const W = 420;
  const H = 230;
  const gateW = 70;
  const gateH = 44;

  function gateLabel(t: GateType) { return t; }

  function inputValue(id: string): 0 | 1 {
    return (evalResult.values[id] ?? 0) as 0 | 1;
  }

  return (
    <GameShell
      title="Logic Gates"
      status={<p className="muted" style={{ margin: 0, fontSize: 13 }}>Level {levelIndex + 1}/{LOGIC_LEVELS.length} · {completed.length} completed · Target output: {level.target}</p>}
      onHowToPlay={() => setShowHow(true)}
      onStats={() => { setStats(getGameStats(GAME_ID)); setShowStats(true); }}
      onLeaderboard={() => setShowLeaderboard(true)}
    >
      <div className="card" style={{ padding: 16, display: "grid", gap: 14 }}>
        <div>
          <p className="muted" style={{ margin: "0 0 4px", fontSize: 12, fontWeight: 700, letterSpacing: "0.06em" }}>LEVEL {levelIndex + 1}</p>
          <h2 style={{ margin: 0, fontSize: 20 }}>{level.name.replace(/^Level \d+:\s*/, "")}</h2>
          <p style={{ margin: "6px 0 0", lineHeight: 1.7 }}>{level.description}</p>
        </div>

        {/* Circuit */}
        <div style={{ overflowX: "auto" }}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Logic circuit for ${level.name}. Output is ${evalResult.output}. Target is ${level.target}.`} style={{ width: "100%", maxWidth: 520, height: "auto", display: "block", margin: "0 auto", background: "var(--bg-soft)", borderRadius: 14, border: "1px solid var(--border)" }}>
            {/* wires */}
            {level.gates.map((gate) => gate.inputs.map((inp, idx) => {
              const src = level.inputs.find((i) => i.id === inp);
              const srcGate = level.gates.find((g) => g.id === inp);
              const fromX = src ? src.x + 26 : (srcGate ? srcGate.x + gateW : 40);
              const fromY = src ? src.y : (srcGate ? srcGate.y : 100);
              const toX = gate.x;
              const toY = gate.y + (gate.inputs.length === 1 ? 0 : (idx === 0 ? -10 : 10));
              const active = inputValue(inp) === 1;
              return <path key={`${gate.id}-${inp}-${idx}`} d={`M ${fromX} ${fromY} L ${gate.x - 20} ${toY} L ${toX} ${toY}`} fill="none" stroke={active ? "var(--accent)" : "var(--border-strong)"} strokeWidth={active ? 2.5 : 1.8} />;
            }))}
            {/* output wire */}
            {(() => {
              const g = level.gates.find((x) => x.id === level.outputFrom);
              if (!g) return null;
              const active = evalResult.output === 1;
              return <path d={`M ${g.x + gateW} ${g.y} L ${W - 60} ${g.y}`} fill="none" stroke={active ? "var(--accent)" : "var(--border-strong)"} strokeWidth={active ? 2.5 : 1.8} />;
            })()}

            {/* input toggles */}
            {level.inputs.map((inp) => {
              const v = inputValue(inp.id);
              const on = v === 1;
              return (
                <g key={inp.id} transform={`translate(${inp.x},${inp.y})`} style={{ cursor: inp.fixed !== undefined ? "default" : "pointer" }} onClick={() => toggleInput(inp.id)}>
                  <rect x={-22} y={-18} width={48} height={36} rx={10} fill={on ? "var(--accent-soft)" : "var(--surface)"} stroke={on ? "var(--accent)" : "var(--border-strong)"} strokeWidth={1.5} />
                  <text x={2} y={-4} textAnchor="middle" fontSize="10" fill="var(--text-muted)" fontWeight="700">{inp.label}{inp.fixed !== undefined ? " (fixed)" : ""}</text>
                  <text x={2} y={12} textAnchor="middle" fontSize="16" fill={on ? "var(--accent)" : "var(--text-muted)"} fontWeight="800">{v}</text>
                </g>
              );
            })}

            {/* gates */}
            {level.gates.map((gate) => {
              const isChoice = level.choice?.gateId === gate.id;
              const type = (isChoice ? choiceValue : gate.type) as GateType;
              const gateOut = inputValue(gate.id);
              return (
                <g key={gate.id} transform={`translate(${gate.x},${gate.y - gateH / 2})`}>
                  <rect x={0} y={0} width={gateW} height={gateH} rx={10} fill="var(--surface)" stroke={gateOut ? "var(--accent)" : "var(--border-strong)"} strokeWidth={1.8} />
                  <text x={gateW / 2} y={gateH / 2 + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={gateOut ? "var(--accent)" : "var(--text)"}>{gateLabel(type)}</text>
                  {isChoice ? <text x={gateW / 2} y={gateH + 14} textAnchor="middle" fontSize="9" fill="var(--accent)" fontWeight="700">choose</text> : null}
                </g>
              );
            })}

            {/* bulb/output */}
            {(() => {
              const on = evalResult.output === 1;
              const targetMet = evalResult.output === level.target;
              const x = W - 38; const y = (level.gates.find((g) => g.id === level.outputFrom)?.y ?? 110);
              return (
                <g transform={`translate(${x},${y})`}>
                  <circle cx={0} cy={0} r={18} fill={on ? "color-mix(in srgb, var(--warning) 35%, var(--surface))" : "var(--surface)"} stroke={targetMet ? "var(--success)" : "var(--border-strong)"} strokeWidth={2} />
                  <text x={0} y={5} textAnchor="middle" fontSize="16">{on ? "💡" : "○"}</text>
                  <text x={0} y={34} textAnchor="middle" fontSize="9" fill={targetMet ? "var(--success)" : "var(--text-muted)"} fontWeight="700">{targetMet ? "MATCH" : `out ${evalResult.output}`}</text>
                </g>
              );
            })()}
          </svg>
        </div>

        {/* controls */}
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {level.inputs.filter((i) => i.fixed === undefined).map((inp) => {
              const v = inputValue(inp.id);
              return (
                <button key={inp.id} type="button" className={`btn ${v ? "btn-primary" : "btn-ghost"}`} onClick={() => toggleInput(inp.id)} aria-pressed={v === 1} aria-label={`Toggle input ${inp.label}, currently ${v}`} style={{ minHeight: 48, minWidth: 88 }}>
                  {inp.label}: {v}
                </button>
              );
            })}
          </div>

          {level.choice ? (
            <div>
              <p style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700 }}>Choose the gate for the empty slot:</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {level.choice.options.map((opt) => (
                  <button key={opt} type="button" className={`btn ${choiceValue === opt ? "btn-primary" : "btn-ghost"}`} onClick={() => level.choice && setChoice(level.choice.gateId, opt)} aria-pressed={choiceValue === opt} style={{ minHeight: 44, minWidth: 72 }}>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" className="btn btn-primary" onClick={confirmLevel} style={{ minHeight: 44 }}>
              {solved ? "Check & continue" : "Check"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setShowHint((v) => !v)} aria-expanded={showHint} style={{ minHeight: 44 }}>
              {showHint ? "Hide hint" : "Truth table hint"}
            </button>
            <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={prevLevel} disabled={levelIndex === 0} aria-label="Previous level" style={{ minHeight: 44 }}>Prev</button>
              <button type="button" className="btn btn-ghost" onClick={nextLevel} disabled={levelIndex === LOGIC_LEVELS.length - 1} aria-label="Next level" style={{ minHeight: 44 }}>Next</button>
            </div>
          </div>

          {showHint ? (
            <div className="card" style={{ padding: 12, background: "var(--bg-soft)" }}>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }}><strong>Hint:</strong> {level.hint}</p>
            </div>
          ) : null}

          {showExplain ? (
            <div className="card" style={{ padding: 12, background: "color-mix(in srgb, var(--success) 8%, var(--surface))", borderColor: "color-mix(in srgb, var(--success) 25%, var(--border))" }}>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }}><strong>✅ Correct.</strong> {level.explanation}</p>
              {levelIndex < LOGIC_LEVELS.length - 1 ? (
                <button type="button" className="btn btn-primary" onClick={nextLevel} style={{ marginTop: 10, minHeight: 44 }}>Next level</button>
              ) : (
                <p style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>You completed all levels!</p>
              )}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" }}>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>Progress is saved on this device.</p>
          <button type="button" className="btn btn-ghost" onClick={resetProgress} style={{ minHeight: 36, padding: "6px 10px", fontSize: 12 }}>Reset progress</button>
        </div>
      </div>

      <Modal title="How to play" open={showHow} onClose={() => setShowHow(false)}>
        <div style={{ display: "grid", gap: 10, fontSize: 14, lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}><strong>Light the bulb</strong> by making the circuit output match the target.</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Tap input buttons (or the input boxes) to toggle between 0 and 1.</li>
            <li>Some levels ask you to choose the correct gate for a slot.</li>
            <li>Use the truth-table hint if you get stuck.</li>
            <li>Complete all 20 levels. Progress is saved.</li>
          </ul>
          <p className="muted" style={{ margin: 0 }}>Gates: AND, OR, NOT, XOR, NAND, NOR.</p>
        </div>
      </Modal>

      <StatsModal open={showStats} onClose={() => setShowStats(false)} stats={statsView} title="Logic Gates stats" />
      <LeaderboardModal gameId={GAME_ID} gameName="Logic Gates" open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />
      <ResultModal
        open={showResult}
        onClose={() => setShowResult(false)}
        title="All levels complete!"
        message={`You solved all ${LOGIC_LEVELS.length} logic gate levels.`}
        stats={statsView}
        onPlayAgain={resetProgress}
        playAgainLabel="Play again"
        shareText="share"
        onShare={() => { void shareResult(`IEDC Logic Gates\nCompleted ${completed.length}/${LOGIC_LEVELS.length} levels!`, showToast); }}
      />
    </GameShell>
  );
}
