"use client";

import { useEffect, useRef, useState } from "react";
import { GameShell, Modal, ResultModal, StatsModal, shareResult, type StatsView } from "./GameShell";
import { LeaderboardModal } from "./LeaderboardModal";
import { submitGameResult } from "../../lib/games-client";
import { useToast } from "../ui/ToastProvider";
import { getDateKeyIST, createRng, hashString } from "../../lib/daily";
import { getGameStats, recordGameResult, saveGameState, getGameRecord } from "../../lib/game-storage";
import { QUIZ_QUESTIONS, type QuizQuestion } from "../../config/tech-quiz";

const GAME_ID = "tech-quiz";
const ROUND_SIZE = 10;

type Persisted = {
  questionIds: string[];
  index: number;
  score: number;
  answers: Array<{ qid: string; chosen: number; correct: boolean }>;
  status: "playing" | "done";
};

function pickRound(): QuizQuestion[] {
  // Shuffle using a time-based seed so each round differs
  const seed = hashString(`${Date.now()}-${Math.random()}`);
  const rng = createRng(seed);
  const arr = [...QUIZ_QUESTIONS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, ROUND_SIZE);
}

function byIds(ids: string[]): QuizQuestion[] {
  const map = new Map(QUIZ_QUESTIONS.map((q) => [q.id, q]));
  return ids.map((id) => map.get(id)).filter((q): q is QuizQuestion => !!q);
}

export function TechQuizGame() {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<Persisted["answers"]>([]);
  const [status, setStatus] = useState<"playing" | "done">("playing");
  const [selected, setSelected] = useState<number | null>(null);
  const [showHow, setShowHow] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const submittedRef = useRef(false);
  const hydratedRef = useRef(false);
  const finishTimerRef = useRef<number | null>(null);
  const [stats, setStats] = useState(() => getGameStats(GAME_ID));
  const [dateKey] = useState(() => getDateKeyIST());

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  // load / start
  useEffect(() => {
    const rec = getGameRecord(GAME_ID);
    const st = rec.state as Persisted | undefined;
    if (st && Array.isArray(st.questionIds) && st.questionIds.length > 0 && st.status === "playing") {
      const qs = byIds(st.questionIds);
      if (qs.length === st.questionIds.length) {
        const cleanAnswers = Array.isArray(st.answers) ? st.answers : [];
        const restoredIdx = Math.min(Math.max(0, st.index || 0), qs.length - 1);
        setQuestions(qs);
        setIndex(restoredIdx);
        setScore(st.score || 0);
        setAnswers(cleanAnswers);
        // Prevent double-answering the current question after refresh.
        const currentAns = cleanAnswers.find((a) => a.qid === qs[restoredIdx]?.id);
        setSelected(currentAns ? currentAns.chosen : null);
        if (cleanAnswers.length >= qs.length) {
          setStatus("done");
          submittedRef.current = true;
          setShowResult(true);
        } else {
          setStatus("playing");
        }
        setStats(getGameStats(GAME_ID));
        hydratedRef.current = true;
        return;
      }
    }
    // fresh round
    const qs = pickRound();
    setQuestions(qs);
    setIndex(0);
    setScore(0);
    setAnswers([]);
    setSelected(null);
    setStatus("playing");
    setStats(getGameStats(GAME_ID));
    hydratedRef.current = true;
  }, []);

  // persist
  useEffect(() => {
    if (!hydratedRef.current || questions.length === 0) return;
    const payload: Persisted = { questionIds: questions.map((q) => q.id), index, score, answers, status };
    saveGameState(GAME_ID, payload);
  }, [questions, index, score, answers, status]);

  // save on hide
  useEffect(() => {
    function onVis() {
      if (document.visibilityState === "hidden" && questions.length > 0) {
        saveGameState(GAME_ID, { questionIds: questions.map((q) => q.id), index, score, answers, status } satisfies Persisted);
      }
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [questions, index, score, answers, status]);

  const q = questions[index];
  const answered = selected !== null;
  const correct = answered && q ? selected === q.answerIndex : false;

  function choose(optionIndex: number) {
    if (answered || !q || status !== "playing") return;
    setSelected(optionIndex);
    const isCorrect = optionIndex === q.answerIndex;
    const nextScore = score + (isCorrect ? 1 : 0);
    const nextAnswers = [...answers, { qid: q.id, chosen: optionIndex, correct: isCorrect }];
    setScore(nextScore);
    setAnswers(nextAnswers);

    // if last question, finish after a short delay so user sees explanation
    if (index >= questions.length - 1) {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        setStatus("done");
        const newStats = recordGameResult({ gameId: GAME_ID, dateKey, won: nextScore >= Math.ceil(ROUND_SIZE * 0.6), score: nextScore, daily: false });
        setStats(newStats);
        if (!submittedRef.current) {
          submittedRef.current = true;
          void submitGameResult({ gameId: GAME_ID, won: nextScore >= Math.ceil(ROUND_SIZE * 0.6), score: nextScore, mode: "10q" });
        }
        setShowResult(true);
      }, 900);
    }
  }

  function next() {
    if (!answered) return;
    if (index >= questions.length - 1) return;
    setIndex(index + 1);
    setSelected(null);
  }

  function restart() {
    if (finishTimerRef.current !== null) { window.clearTimeout(finishTimerRef.current); finishTimerRef.current = null; }
    submittedRef.current = false;
    const qs = pickRound();
    setQuestions(qs);
    setIndex(0);
    setScore(0);
    setAnswers([]);
    setStatus("playing");
    setSelected(null);
    setShowResult(false);
  }

  const statsView: StatsView = {
    played: stats.played, wins: stats.wins, currentStreak: stats.currentStreak, bestStreak: stats.bestStreak,
    bestScore: stats.bestScore, scoreLabel: "Best score (out of 10)",
  };

  const percent = questions.length > 0 ? Math.round((score / ROUND_SIZE) * 100) : 0;

  return (
    <GameShell
      title="Startup & Tech Quiz"
      status={<p className="muted" style={{ margin: 0, fontSize: 13 }}>Question {Math.min(index + 1, questions.length || ROUND_SIZE)}/{ROUND_SIZE} · Score: {score}</p>}
      onHowToPlay={() => setShowHow(true)}
      onStats={() => { setStats(getGameStats(GAME_ID)); setShowStats(true); }}
      onLeaderboard={() => setShowLeaderboard(true)}
    >
      <div className="card" style={{ padding: 18, display: "grid", gap: 14 }}>
        {q ? (
          <>
            <div>
              <span className="status-pill status-neutral" style={{ display: "inline-flex", marginBottom: 10, fontSize: 11, textTransform: "uppercase" }}>
                {q.category === "startup" ? "Startup" : q.category === "electronics" ? "Electronics" : "Tech"}
              </span>
              <h2 style={{ margin: 0, fontSize: 20, lineHeight: 1.4 }}>{q.question}</h2>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {q.options.map((opt, i) => {
                const isChosen = selected === i;
                const isAnswer = i === q.answerIndex;
                let border = "var(--border)";
                let bg = "var(--surface)";
                let fg = "var(--text)";
                if (answered) {
                  if (isAnswer) { border = "color-mix(in srgb, var(--success) 45%, var(--border))"; bg = "color-mix(in srgb, var(--success) 10%, var(--surface))"; fg = "var(--text)"; }
                  else if (isChosen) { border = "color-mix(in srgb, var(--danger) 45%, var(--border))"; bg = "color-mix(in srgb, var(--danger) 8%, var(--surface))"; }
                  else { fg = "var(--text-muted)"; }
                }
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => choose(i)}
                    disabled={answered}
                    aria-label={`Option ${i + 1}: ${opt}${answered ? (isAnswer ? ", correct answer" : isChosen ? ", your answer" : "") : ""}`}
                    style={{
                      textAlign: "left",
                      minHeight: 52,
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: `1px solid ${border}`,
                      background: bg,
                      color: fg,
                      fontSize: 15,
                      lineHeight: 1.5,
                      cursor: answered ? "default" : "pointer",
                    }}
                  >
                    <span style={{ fontWeight: 700, marginRight: 8, color: "var(--text-muted)" }}>{String.fromCharCode(65 + i)}.</span>
                    {opt}
                    {answered && isAnswer ? <span aria-hidden="true" style={{ marginLeft: 8, color: "var(--success)", fontWeight: 700 }}>✓</span> : null}
                    {answered && isChosen && !isAnswer ? <span aria-hidden="true" style={{ marginLeft: 8, color: "var(--danger)", fontWeight: 700 }}>×</span> : null}
                  </button>
                );
              })}
            </div>

            {answered ? (
              <div className="card" style={{ padding: 12, background: "var(--bg-soft)" }} aria-live="polite">
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>
                  <strong style={{ color: correct ? "var(--success)" : "var(--danger)" }}>{correct ? "Correct." : "Not quite."}</strong>{" "}
                  {q.explanation}
                </p>
              </div>
            ) : null}

            <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>10 questions per round. Score is saved at the end.</p>
              {answered && index < questions.length - 1 ? (
                <button type="button" className="btn btn-primary" onClick={next} style={{ minHeight: 44 }}>Next question</button>
              ) : null}
            </div>
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>Loading questions...</p>
        )}
      </div>

      <Modal title="How to play" open={showHow} onClose={() => setShowHow(false)}>
        <div style={{ display: "grid", gap: 10, fontSize: 14, lineHeight: 1.7 }}>
          <p style={{ margin: 0 }}>Answer <strong>10 multiple-choice questions</strong> on startups, electronics, and tech.</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Tap an option to answer. You’ll see the explanation right away.</li>
            <li>Each round shuffles questions from a larger bank.</li>
            <li>Your best score is saved on this device.</li>
          </ul>
        </div>
      </Modal>

      <StatsModal open={showStats} onClose={() => setShowStats(false)} stats={statsView} title="Quiz stats" />
      <LeaderboardModal gameId={GAME_ID} gameName="Startup & Tech Quiz" open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />
      <ResultModal
        open={showResult}
        onClose={() => setShowResult(false)}
        title={percent >= 60 ? "Nice work!" : "Good effort"}
        message={`You scored ${score} out of ${ROUND_SIZE} (${percent}%).`}
        stats={statsView}
        onPlayAgain={restart}
        shareText="share"
        onShare={() => { void shareResult(`IEDC Startup & Tech Quiz\nScore: ${score}/${ROUND_SIZE} (${percent}%)`, showToast); }}
      >
        <div className="card" style={{ padding: 12, background: "var(--bg-soft)" }}>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7 }} className="muted">
            {percent >= 80 ? "Great job — you know your stuff." : percent >= 60 ? "Solid score. A bit more practice and you'll ace it." : "Keep learning — try another round!"}
          </p>
        </div>
      </ResultModal>
    </GameShell>
  );
}
