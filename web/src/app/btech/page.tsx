import Link from "next/link";

/**
 * B.Tech page
 * Structured like other section pages (header card + content/empty state).
 * Placeholder content for now; easy to fill with real resources later.
 */
const PLACEHOLDER_SECTIONS = [
  {
    title: "Academic Calendar",
    description: "Semester schedules, important dates, and exam timelines.",
  },
  {
    title: "Syllabus & Notes",
    description: "Department and semester-wise syllabus links and study materials.",
  },
  {
    title: "Exam & Results",
    description: "Exam notifications, timetables, and result links when available.",
  },
  {
    title: "Useful Links",
    description: "College portals, forms, and other academic resources.",
  },
];

export default function BTechPage() {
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
          College-related academic info and resources in one place. This section will be updated with
          semester-wise materials and important links.
        </p>
      </section>

      <section className="card" style={{ padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Resource categories</h2>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>
              Resources will appear here once they are added.
            </p>
          </div>
          <span
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              background: "var(--surface-muted)",
              padding: "6px 10px",
              borderRadius: 999,
              border: "1px solid var(--border)",
            }}
          >
            Coming soon
          </span>
        </div>

        <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {PLACEHOLDER_SECTIONS.map((section) => (
            <div
              key={section.title}
              className="card"
              style={{ padding: 16, background: "var(--bg-soft)", borderStyle: "dashed" }}
            >
              <div style={{ fontWeight: 600, marginBottom: 6, color: "var(--text)" }}>{section.title}</div>
              <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.6 }}>
                {section.description}
              </p>
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 16,
            padding: 16,
            borderRadius: 12,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, fontWeight: 600, color: "var(--text)" }}>No resources added yet</p>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.6 }}>
            Check back later, or reach out to the IEDC team if you need a specific resource.
          </p>
          <Link href="/contacts" style={{ display: "inline-block", marginTop: 10, fontSize: 14, fontWeight: 600, color: "var(--accent)" }}>
            Go to Contacts
          </Link>
        </div>
      </section>
    </div>
  );
}

