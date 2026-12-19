"use client";

import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { getGameBySlug } from "../../../config/games";
import { WordGuessGame } from "../../../components/games/WordGuessGame";
import { MiniSudokuGame } from "../../../components/games/MiniSudokuGame";
import { NumberMergeGame } from "../../../components/games/NumberMergeGame";
import { MemoryMatchGame } from "../../../components/games/MemoryMatchGame";
import { LogicGatesGame } from "../../../components/games/LogicGatesGame";
import { TechQuizGame } from "../../../components/games/TechQuizGame";

export default function GamePage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : Array.isArray(params?.slug) ? params?.slug[0] : "";
  const game = getGameBySlug(slug);
  const [disabled, setDisabled] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!game) return;
    let active = true;
    fetch("/api/games/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        const cfg = (json?.data || []).find((c: any) => c.gameId === game.slug);
        setDisabled(cfg ? cfg.enabled === false : false);
      })
      .catch(() => {})
      .finally(() => { if (active) setChecked(true); });
    return () => { active = false; };
  }, [game]);

  if (!game) return notFound();

  if (checked && disabled) {
    return (
      <div className="card" style={{ padding: 24, maxWidth: 640, margin: "0 auto", display: "grid", gap: 10 }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>GAME UNAVAILABLE</p>
        <h1 style={{ margin: 0, fontSize: 28 }}>{game.title}</h1>
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>This game is temporarily disabled by an admin. Please check back later.</p>
        <div><Link href="/games" className="btn btn-primary" style={{ textDecoration: "none" }}>Back to Game Center</Link></div>
      </div>
    );
  }

  switch (game.slug) {
    case "word-guess":
      return <WordGuessGame />;
    case "mini-sudoku":
      return <MiniSudokuGame />;
    case "number-merge":
      return <NumberMergeGame />;
    case "memory-match":
      return <MemoryMatchGame />;
    case "logic-gates":
      return <LogicGatesGame />;
    case "tech-quiz":
      return <TechQuizGame />;
    default:
      return notFound();
  }
}
