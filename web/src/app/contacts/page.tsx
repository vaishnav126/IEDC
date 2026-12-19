"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { ContactGroupSection } from "../../components/contacts/ContactGroupSection";
import { GeneralContactCard } from "../../components/contacts/GeneralContactCard";
import { mockContacts } from "../../lib/mock-data";
import type { Contact, ContactGroup } from "../../lib/types";

const GROUP_LABELS: Record<ContactGroup, string> = {
  faculty: "Faculty Coordinators",
  student_lead: "Student Leads",
  team: "Team / Core Members",
  general: "General Contacts",
};

const GROUP_ORDER: ContactGroup[] = ["faculty", "student_lead", "team", "general"];

type LoadState = "loading" | "ready" | "error";

function groupPriority(group: ContactGroup) {
  const idx = GROUP_ORDER.indexOf(group);
  return idx === -1 ? 999 : idx;
}

function sortContacts(contacts: Contact[]) {
  return [...contacts].sort((a, b) => {
    const gd = groupPriority(a.group) - groupPriority(b.group);
    if (gd !== 0) return gd;
    return (a.order ?? 999) - (b.order ?? 999);
  });
}

function groupContacts(contacts: Contact[]) {
  const sorted = sortContacts(contacts);
  return GROUP_ORDER.map((group) => ({
    group,
    label: GROUP_LABELS[group],
    items: sorted.filter((c) => c.group === group),
  })).filter((g) => g.items.length > 0);
}

function pickGeneralContact(contacts: Contact[]): { general: Contact | null; rest: Contact[] } {
  const sorted = sortContacts(contacts);
  const generalIndex = sorted.findIndex((c) => c.group === "general");
  if (generalIndex === -1) return { general: null, rest: sorted };
  const general = sorted[generalIndex];
  const rest = sorted.filter((_, i) => i !== generalIndex);
  return { general, rest };
}

async function fetchContacts(): Promise<Contact[]> {
  const res = await fetch("/api/contacts", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Contacts request failed (${res.status})`);
  }
  const body = (await res.json()) as { data?: unknown; error?: { message?: string } };
  if (!Array.isArray(body.data)) {
    // Fallback: tolerate an unexpected but non-crashing shape during local dev.
    throw new Error(body.error?.message || "Invalid contacts response.");
  }
  return body.data as Contact[];
}

/**
 * CONTACTS PAGE (T8)
 * Spec: docs/CONTACTS_PAGE_SPEC.md
 * Data: GET /api/contacts (public). Fallback to mock data in dev if API is unavailable.
 */
export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    setError(null);
    setUsedFallback(false);
    try {
      const data = await fetchContacts();
      setContacts(sortContacts(data));
      setState("ready");
    } catch (err) {
      // Dev-friendly fallback so the page stays usable before DB wiring.
      if (mockContacts.length > 0) {
        setContacts(sortContacts(mockContacts));
        setUsedFallback(true);
        setState("ready");
        return;
      }
      setError(err instanceof Error ? err.message : "Couldn't load contacts.");
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const { general, rest } = useMemo(() => pickGeneralContact(contacts), [contacts]);
  const groups = useMemo(() => groupContacts(rest), [rest]);
  const hasAny = contacts.length > 0;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section className="card" style={{ padding: 20 }}>
        <p className="muted" style={{ margin: 0, fontSize: 13, fontWeight: 600, letterSpacing: "0.02em" }}>
          IEDC CELL
        </p>
        <h1 style={{ margin: "8px 0 6px", fontSize: 30, lineHeight: 1.2 }}>Contacts</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 700 }}>
          Who to reach in the IEDC cell. For event or registration queries, contact the student lead or the IEDC email.
        </p>
      </section>

      {state === "loading" ? <ContactsSkeleton /> : null}

      {state === "error" ? (
        <section className="card" style={{ padding: 20 }} role="alert">
          <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Couldn&apos;t load contacts</h2>
          <p className="muted" style={{ margin: "0 0 14px", fontSize: 14 }}>
            {error || "Please check your connection and try again."}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--accent)",
              color: "var(--bg)",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
              minHeight: 44,
            }}
          >
            Try again
          </button>
        </section>
      ) : null}

      {state === "ready" ? (
        <>
          <GeneralContactCard contact={general} />

          {usedFallback ? (
            <p className="muted" style={{ margin: 0, fontSize: 12 }}>
              Showing local contact data (API unavailable).
            </p>
          ) : null}

          {!hasAny ? (
            <section className="card" style={{ padding: 24, textAlign: "center" }}>
              <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>No contacts yet</h2>
              <p className="muted" style={{ margin: 0 }}>
                Contact details will be updated soon.
              </p>
            </section>
          ) : null}

          {groups.map((group) => (
            <ContactGroupSection
              key={group.group}
              group={group.group}
              label={group.label}
              contacts={group.items}
            />
          ))}

          {hasAny && groups.length === 0 && !general ? (
            <section className="card" style={{ padding: 24, textAlign: "center" }}>
              <p className="muted" style={{ margin: 0 }}>Contact details will be updated soon.</p>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function ContactsSkeleton() {
  return (
    <div style={{ display: "grid", gap: 16 }} aria-label="Loading contacts">
      <div className="card" style={{ padding: 18, background: "var(--bg-soft)" }}>
        <SkeletonBlock width={120} height={12} />
        <SkeletonBlock width="60%" height={22} style={{ marginTop: 10 }} />
        <SkeletonBlock width="90%" height={14} style={{ marginTop: 10 }} />
        <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
          <SkeletonBlock width={90} height={40} radius={12} />
          <SkeletonBlock width={90} height={40} radius={12} />
          <SkeletonBlock width={110} height={40} radius={12} />
        </div>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <SkeletonBlock width={180} height={18} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <SkeletonBlock width={46} height={46} radius={14} />
                <div style={{ flex: 1 }}>
                  <SkeletonBlock width="70%" height={14} />
                  <SkeletonBlock width="45%" height={12} style={{ marginTop: 8 }} />
                </div>
              </div>
              <SkeletonBlock width="80%" height={12} style={{ marginTop: 14 }} />
              <SkeletonBlock width="55%" height={12} style={{ marginTop: 8 }} />
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <SkeletonBlock width={72} height={38} radius={12} />
                <SkeletonBlock width={72} height={38} radius={12} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SkeletonBlock({
  width,
  height,
  radius = 8,
  style,
}: {
  width: number | string;
  height: number;
  radius?: number;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden
      style={{
        width,
        height,
        borderRadius: radius,
        background: "linear-gradient(90deg, var(--surface-muted) 25%, var(--bg-soft) 37%, var(--surface-muted) 63%)",
        border: "1px solid var(--border)",
        ...style,
      }}
    />
  );
}


