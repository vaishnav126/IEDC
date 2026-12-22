"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "./AdminGuard";

type Me = { id: string; name: string; post?: string };

type AdminCard = {
  href: string;
  title: string;
  description: string;
  /** Hidden from student leads when true. */
  facultyOnly?: boolean;
};

const ADMIN_CARDS: AdminCard[] = [
  {
    href: "/admin/important-notice",
    title: "Important Notice Banner",
    description: "Publish or turn off the banner shown on Home.",
  },
  {
    href: "/admin/notices",
    title: "Manage Notices",
    description: "Create, pin, and delete notice board posts.",
  },
  {
    href: "/admin/events",
    title: "Manage Events",
    description: "Create or edit events, posters, registrations, attendance, and certificates.",
  },
  {
    href: "/admin/ideas",
    title: "Review Ideas",
    description: "Update Idea Bin statuses and leave review notes.",
  },
  {
    href: "/admin/games",
    title: "Manage Games",
    description: "Enable/disable games, moderate scores, and reset leaderboards.",
  },
  {
    href: "/admin/users",
    title: "Manage Users",
    description:
      "List users and filter by post. Only faculty coordinators can change a user's post.",
  },
  {
    href: "/admin/quote",
    title: "Home Quote Override",
    description: "Set a custom quote for Home or return to the daily rotation.",
  },
  {
    href: "/admin/contacts",
    title: "Contacts",
    description: "Manage contact groups, order, phone/email, and social links.",
  },
  {
    href: "/admin/btech",
    title: "B.Tech Resources",
    description: "Add, edit, and remove B.Tech links and notes by category.",
  },
  {
    href: "/admin/certificates",
    title: "Certificates Overview",
    description: "See every issued certificate, revoke, or jump to an event to re-issue.",
  },
  {
    href: "/admin/activity",
    title: "Activity Log",
    description: "Review admin actions newest first and filter by type.",
  },
];

export default function AdminHomePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { data?: Me };
        if (active) setMe(json.data ?? null);
      } catch {
        // AdminGuard handles access; the greeting just stays generic.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const post = me?.post || "";
  const cards = ADMIN_CARDS.filter((card) => !(card.facultyOnly && post !== "faculty_coordinator"));

  return (
    <AdminGuard>
      <div style={{ display: "grid", gap: 16 }}>
        <section>
          <p
            className="muted"
            style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em" }}
          >
            ADMIN
          </p>
          <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Admin Console</h1>
          <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>
            {loading
              ? "Signed in as: loading..."
              : `Signed in as: ${me?.name || "Admin"} (${post || "unknown post"})`}
          </p>
          <p className="muted" style={{ margin: "6px 0 0", lineHeight: 1.7, fontSize: 13 }}>
            All changes are stored in temporary in-memory mock data and are lost when the server
            restarts.
          </p>
        </section>

        <nav aria-label="Admin tools">
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gap: 12,
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            }}
          >
            {cards.map((card) => (
              <li key={card.href}>
                <Link className="card card-interactive" href={card.href} style={{ padding: 16, display: "block", height: "100%" }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 16 }}>{card.title}</span>
                  <span className="muted" style={{ display: "block", marginTop: 6, fontSize: 13, lineHeight: 1.6 }}>
                    {card.description}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          Admin access: student leads and faculty coordinators. User post changes require a faculty
          coordinator account (student leads see a read-only user list).
        </p>
      </div>
    </AdminGuard>
  );
}
