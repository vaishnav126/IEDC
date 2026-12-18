"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GAME_ITEMS } from "../../config/navigation";

export default function GamesPage() {
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}>
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}>PLAY & LEARN</p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Game Center</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700, lineHeight: 1.7 }}>
          Quick games and challenges for the IEDC community. More games will be added here.
        </p>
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
              const available = game.status === "available";
              const inner = (
                <div className="card" style={{ padding: 18, height: "100%", opacity: available ? 1 : 0.9 }}>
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
                        fontSize: 20,
                        border: "1px solid color-mix(in srgb, var(--accent) 18%, var(--border))",
                      }}
                    >
                      {game.icon === "puzzle" ? "🧩" : game.icon === "trophy" ? "🏆" : "🎮"}
                    </div>
                    <span className={`status-pill ${available ? "status-open" : "status-neutral"}`}>
                      {available ? "Play" : "Coming soon"}
                    </span>
                  </div>
                  <h2 style={{ margin: "14px 0 6px", fontSize: 18 }}>{game.title}</h2>
                  <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>{game.description}</p>
                  {!available ? (
                    <p className="muted" style={{ margin: "12px 0 0", fontSize: 12 }}>
                      {ready ? "This game will be available in a future update." : ""}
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
