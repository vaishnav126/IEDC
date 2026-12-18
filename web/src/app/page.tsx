"use client";

import { useEffect, useState } from "react";
import { HeroBanner } from "../components/home/HeroBanner";
import { QuickStatusStrip } from "../components/home/QuickStatusStrip";
import { HomeSectionGrid } from "../components/home/HomeSectionGrid";
import { NoticePreviewList } from "../components/home/NoticePreviewList";
import { EventPreviewList } from "../components/home/EventPreviewList";
import { ImportantNoticeBanner } from "../components/home/ImportantNoticeBanner";
import { QuoteSection } from "../components/home/QuoteSection";
import { getHomeEvents, getHomeNotices, getHomeSummary, type HomeSummary } from "../lib/home-data";
import type { Notice } from "../lib/types";
import type { EventWithRegistration } from "../components/events/EventRegisterButton";
import { getQuoteForDate } from "../config/quotes";

/**
 * HOME PAGE
 * - Important notice banner (admin-controlled, renders nothing when none active)
 * - Latest notices + upcoming events previews
 * - All section entry points from shared nav config
 * - Quick status strip only when authenticated summary is available
 * - Daily quote at the bottom
 */
type LoadState<T> = {
  data: T;
  loading: boolean;
  error: string | null;
};

function PreviewSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div style={{ display: "grid", gap: 10 }} aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            padding: 14,
            border: "1px solid var(--border)",
            borderRadius: 12,
            background: "var(--bg-soft)",
          }}
        >
          <div style={{ height: 10, width: "35%", background: "var(--surface-muted)", borderRadius: 6 }} />
          <div style={{ height: 14, width: "78%", background: "var(--surface-muted)", borderRadius: 6, marginTop: 10 }} />
          <div style={{ height: 10, width: "55%", background: "var(--surface-muted)", borderRadius: 6, marginTop: 10 }} />
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const [notices, setNotices] = useState<LoadState<Notice[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const [events, setEvents] = useState<LoadState<EventWithRegistration[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [importantNotice, setImportantNotice] = useState<{ message: string; linkUrl?: string; linkLabel?: string } | null>(null);
  const [quote] = useState(() => getQuoteForDate(new Date()));

  useEffect(() => {
    let active = true;

    (async () => {
      const [noticeResult, eventResult, summaryResult, importantResult] = await Promise.allSettled([
        getHomeNotices(),
        getHomeEvents(),
        getHomeSummary(),
        fetch("/api/important-notice", { cache: "no-store" }).then(async (r) => (r.ok ? r.json() : null)),
      ]);

      if (!active) return;

      if (noticeResult.status === "fulfilled") {
        setNotices({ data: noticeResult.value, loading: false, error: null });
      } else {
        setNotices({
          data: [],
          loading: false,
          error: "Please check your connection and try again.",
        });
      }

      if (eventResult.status === "fulfilled") {
        setEvents({ data: eventResult.value as EventWithRegistration[], loading: false, error: null });
      } else {
        setEvents({
          data: [],
          loading: false,
          error: "Please check your connection and try again.",
        });
      }

      // Summary is optional/auth-gated: null means "hide strip" (no error shown).
      setSummary(summaryResult.status === "fulfilled" ? summaryResult.value : null);

      if (importantResult.status === "fulfilled") {
        const payload = importantResult.value as { data?: { message: string; linkUrl?: string; linkLabel?: string } | null } | null;
        setImportantNotice(payload?.data ?? null);
      } else {
        setImportantNotice(null);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  function handleEventChange(next: EventWithRegistration) {
    setEvents((prev) => ({
      ...prev,
      data: prev.data.map((e) => (e.id === next.id ? next : e)),
    }));
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {/* Important notice banner: only when admin has set an active one. */}
      {importantNotice ? <ImportantNoticeBanner notice={importantNotice} /> : null}

      <HeroBanner />

      {/* Quick status strip: shown only when an authenticated summary is available. */}
      {summary ? <QuickStatusStrip summary={summary} /> : null}

      <HomeSectionGrid />

      <section
        aria-label="Latest updates"
        style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}
      >
        {notices.loading ? (
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Latest Notices</h2>
              <span className="muted" style={{ fontSize: 13 }}>View all</span>
            </div>
            <PreviewSkeleton rows={3} />
          </div>
        ) : (
          <NoticePreviewList notices={notices.data} error={notices.error} />
        )}

        {events.loading ? (
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Upcoming Events</h2>
              <span className="muted" style={{ fontSize: 13 }}>View all</span>
            </div>
            <PreviewSkeleton rows={3} />
          </div>
        ) : (
          <EventPreviewList events={events.data} error={events.error} onEventChange={handleEventChange} />
        )}
      </section>

      {/* Quote at the bottom of Home (above taskbar spacing). */}
      <QuoteSection quote={quote} />
    </div>
  );
}
