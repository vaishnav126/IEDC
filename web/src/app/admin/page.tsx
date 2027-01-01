"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminGuard } from "./AdminGuard";
import { canAccessSection, type AdminSection } from "../../config/roles";

type Me = { id: string; name: string; post?: string };

type AdminCard = {
  href: string;
  title: string;
  description: string;
  section: AdminSection;
};

const ADMIN_CARDS: AdminCard[] = [
  {
    href: "/admin/important-notice",
    title: "Important Notice Banner",
    description: "Publish or turn off the banner shown on Home.",
    section: "important_notice",
  },
  {
    href: "/admin/notices",
    title: "Manage Notices",
    description: "Create, pin, and delete notice board posts.",
    section: "notices",
  },
  {
    href: "/admin/events",
    title: "Manage Events",
    description: "Create or edit events, posters, registrations, attendance, and certificates.",
    section: "events",
  },
  {
    href: "/admin/ideas",
    title: "Review Ideas",
    description: "Update Idea Bin statuses and leave review notes.",
    section: "ideas",
  },
  {
    href: "/admin/games",
    title: "Manage Games",
    description: "Enable or disable Game Center games and review leaderboards.",
    section: "games",
  },
  {
    href: "/admin/quote",
    title: "Quote of the Day",
    description: "Set or clear the home-page quote override.",
    section: "quote",
  },
  {
    href: "/admin/btech",
    title: "Manage B.Tech",
    description: "Add or remove B.Tech resources and syllabus links.",
    section: "btech",
  },
  {
    href: "/admin/contacts",
    title: "Manage Contacts",
    description: "Manage Public / Team / Faculty contacts shown on the Contact page.",
    section: "contacts",
  },
  {
    href: "/admin/certificates",
    title: "Manage Certificates",
    description: "View, download, and remove issued certificates.",
    section: "certificates",
  },
  {
    href: "/admin/activity",
    title: "Activity / Audit Log",
    description: "Review who made admin changes and when.",
    section: "activity_log",
  },
  {
    href: "/admin/users",
    title: "Manage Users & Posts",
    description: "List users and assign student / student lead / faculty coordinator posts.",
    section: "users",
  },
];

function Content() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/me", { cache: "no-store", credentials: "include" });
        if (!res.ok) throw new Error("auth");
        const json = (await res.json()) as { data?: Me };
        if (active) setMe(json.data ?? null);
      } catch {
        if (active) setMe(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const visibleCards = ADMIN_CARDS.filter((card) => canAccessSection((me?.post as any) ?? null, card.section));

  return (
    <main>
      <section style={{ padding: "8px 0 24px" }}>
        <p className="eyebrow">Admin</p>
        <h1 className="page-title">Admin Panel</h1>
        <p className="page-subtitle">
          {loading
            ? "Checking your role..."
            : `Signed in as ${me?.name || "admin"} (${me?.post || "unknown"}).`}
        </p>
      </section>

      <section className="grid cols-2">
        {visibleCards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="card"
            style={{ padding: 20, textDecoration: "none", color: "inherit" }}
          >
            <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>{card.title}</h2>
            <p className="muted" style={{ margin: 0 }}>{card.description}</p>
          </Link>
        ))}
      </section>

      {!loading && visibleCards.length === 0 ? (
        <p className="muted" style={{ marginTop: 12 }}>No admin sections are available for your role.</p>
      ) : null}

      <p className="muted" style={{ marginTop: 16, fontSize: 13 }}>
        Access is controlled by a server-side permission table; the admin account keeps full access.
      </p>
    </main>
  );
}

export default function AdminHomePage() {
  return (
    <AdminGuard>
      <Content />
    </AdminGuard>
  );
}