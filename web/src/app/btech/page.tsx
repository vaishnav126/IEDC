"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { BTechCategory, BTechResource } from "../../lib/types";
import { BTECH_CATEGORIES, BTECH_CATEGORY_LABELS } from "../../config/btech";
import { listBTechResources } from "../../lib/api";
import { formatDate } from "../../lib/utils";

type LoadState = "loading" | "ready" | "error";

export default function BTechPage() {
  const [state, setState] = useState<LoadState>("loading");
  const [resources, setResources] = useState<BTechResource[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<"all" | BTechCategory>("all");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setState("loading");
      setError(null);
      const res = await listBTechResources();
      if (!active) return;
      if (res.error) {
        setError(res.error.message || "Could not load B.Tech resources.");
        setState("error");
        return;
      }
      setResources(Array.isArray(res.data) ? res.data : []);
      setState("ready");
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const visible = useMemo(() => {
    if (category === "all") return resources;
    return resources.filter((r) => r.category === category);
  }, [resources, category]);

  const counts = useMemo(() => {
    const map: Partial<Record<BTechCategory, number>> = {};
    for (const r of resources) map[r.category] = (map[r.category] || 0) + 1;
    return map;
  }, [resources]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section
        className="card"
        style={{ padding: 20, background: "linear-gradient(180deg, var(--surface) 0%, var(--bg-soft) 100%)" }}
      >
        <p className="muted" style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 0.4 }}>
          IEDC / ACADEMICS
        </p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>B.Tech</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 720, lineHeight: 1.7 }}>
          Academic calendar, syllabus, exam notices, and study materials shared by the IEDC team.
          Use the filters to find the resource you need.
        </p>
      </section>

      <section className="card" style={{ padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Resources</h2>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              {state === "ready"
                ? `${resources.length} resource${resources.length === 1 ? "" : "s"} available`
                : "Loading resources..."}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label="Filter resources by category">
            <button
              type="button"
              className="btn"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
              style={{
                minHeight: 36,
                padding: "6px 12px",
                fontSize: 13,
                background: category === "all" ? "var(--accent-soft)" : "var(--surface)",
                borderColor: category === "all" ? "var(--accent)" : "var(--border)",
                color: category === "all" ? "var(--accent)" : "var(--text-muted)",
              }}
            >
              All{state === "ready" ? ` (${resources.length})` : ""}
            </button>
            {BTECH_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className="btn"
                aria-pressed={category === cat}
                onClick={() => setCategory(cat)}
                style={{
                  minHeight: 36,
                  padding: "6px 12px",
                  fontSize: 13,
                  background: category === cat ? "var(--accent-soft)" : "var(--surface)",
                  borderColor: category === cat ? "var(--accent)" : "var(--border)",
                  color: category === cat ? "var(--accent)" : "var(--text-muted)",
                }}
              >
                {BTECH_CATEGORY_LABELS[cat]}
                {state === "ready" && counts[cat] ? ` (${counts[cat]})` : ""}
              </button>
            ))}
          </div>
        </div>

        {state === "loading" ? (
          <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }} aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card" style={{ padding: 16, background: "var(--bg-soft)" }}>
                <div style={{ height: 12, width: "35%", background: "var(--surface-muted)", borderRadius: 6 }} />
                <div style={{ height: 16, width: "75%", background: "var(--surface-muted)", borderRadius: 6, marginTop: 12 }} />
                <div style={{ height: 12, width: "90%", background: "var(--surface-muted)", borderRadius: 6, marginTop: 10 }} />
              </div>
            ))}
          </div>
        ) : null}

        {state === "error" ? (
          <div role="alert" style={{ marginTop: 16, padding: 16, borderRadius: 12, border: "1px solid color-mix(in srgb, var(--danger) 30%, var(--border))", background: "color-mix(in srgb, var(--danger) 6%, var(--surface))" }}>
            <p style={{ margin: 0, fontWeight: 600, color: "var(--danger)" }}>Could not load resources</p>
            <p className="muted" style={{ margin: "6px 0 12px", fontSize: 14 }}>{error || "Please try again."}</p>
            <button type="button" className="btn btn-primary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
          </div>
        ) : null}

        {state === "ready" && resources.length === 0 ? (
          <div style={{ marginTop: 16, padding: 16, borderRadius: 12, background: "var(--bg-soft)", border: "1px dashed var(--border)", textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No resources added yet</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.6 }}>
              Check back later, or reach out to the IEDC team if you need a specific resource.
            </p>
            <Link href="/contacts" style={{ display: "inline-block", marginTop: 10, fontSize: 14, fontWeight: 600, color: "var(--accent)" }}>
              Go to Contacts
            </Link>
          </div>
        ) : null}

        {state === "ready" && resources.length > 0 && visible.length === 0 ? (
          <div style={{ marginTop: 16, padding: 16, borderRadius: 12, background: "var(--bg-soft)", border: "1px dashed var(--border)", textAlign: "center" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No resources in this category</p>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Choose another category or select All.
            </p>
          </div>
        ) : null}

        {state === "ready" && visible.length > 0 ? (
          <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {visible.map((r) => {
              const href = r.url || r.fileUrl;
              return (
                <article key={r.id} className="card" style={{ padding: 16, background: "var(--bg-soft)", display: "grid", gap: 8, alignContent: "start" }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", color: "var(--accent)", textTransform: "uppercase", padding: "3px 8px", borderRadius: 999, background: "var(--accent-soft)", border: "1px solid color-mix(in srgb, var(--accent) 14%, var(--border))" }}>
                      {BTECH_CATEGORY_LABELS[r.category] || "Other"}
                    </span>
                    {r.department ? <span className="pill">{r.department}</span> : null}
                    {r.semester ? <span className="pill">Sem {r.semester}</span> : null}
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16, lineHeight: 1.35 }}>{r.title}</h3>
                  {r.description ? (
                    <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.6 }}>{r.description}</p>
                  ) : null}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ minHeight: 36, padding: "6px 12px", fontSize: 13 }}>
                        Open resource
                      </a>
                    ) : (
                      <span className="muted" style={{ fontSize: 12 }}>Link coming soon</span>
                    )}
                    {r.updatedAt ? (
                      <span className="muted" style={{ fontSize: 12 }}>Updated {formatDate(r.updatedAt)}</span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>
    </div>
  );
}
