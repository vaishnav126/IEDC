import { NextResponse } from "next/server";
import { mockEvents, mockRegistrations, mockUsers } from "../../../../lib/mock-data";
import { notifyUsers } from "../../../../lib/notifications";
import { getNotificationSettings } from "../../../../lib/notification-store";

/**
 * POST /api/jobs/event-reminders
 * Scheduled job (cron) for event reminders.
 *
 * TODO(auth): protect with a secret/cron token (e.g. Authorization: Bearer $CRON_SECRET).
 * TODO(db): persist "sent reminder" markers to avoid duplicate sends.
 * TODO(scheduler): call this every 15 minutes from your scheduler (Vercel Cron / GitHub Actions / server cron).
 *
 * Sends reminders for registered users based on per-user timing (1d / 1h / both).
 */
export async function POST() {
  const now = Date.now();
  const windows = [
    { key: "1d" as const, minMs: 23 * 60 * 60 * 1000, maxMs: 25 * 60 * 60 * 1000, label: "tomorrow" },
    { key: "1h" as const, minMs: 45 * 60 * 1000, maxMs: 75 * 60 * 1000, label: "in 1 hour" },
  ];

  let planned = 0;
  for (const event of mockEvents) {
    const start = new Date(event.startAt || event.date).getTime();
    if (!Number.isFinite(start) || start <= now) continue;
    const diff = start - now;
    const window = windows.find((w) => diff >= w.minMs && diff <= w.maxMs);
    if (!window) continue;

    const regs = mockRegistrations.filter(
      (r) => r.eventId === event.id && (r.status === "registered" || r.status === "confirmed" || r.status === "pending_payment"),
    );
    const users = mockUsers.filter((u) => regs.some((r) => r.studentId === u.id));
    if (users.length === 0) continue;

    // Filter users whose timing preference matches this window.
    const eligible = users.filter((u) => {
      const settings = getNotificationSettings(u.id);
      if (!settings.masterEnabled) return false;
      const t = settings.eventReminders.timing;
      return t === "both" || t === window.key;
    });

    const res = notifyUsers(eligible, {
      type: "eventReminders",
      title: `Reminder: ${event.title}`,
      body: `Starts ${window.label} (${new Date(start).toLocaleString()}). Venue: ${event.venue || "TBA"}.`,
      url: `/events/${event.id}`,
    });
    planned += res.planned;
  }

  // TODO: record sent markers (eventId + window + userId) to prevent duplicates.
  return NextResponse.json({ data: { ok: true, planned, ranAt: new Date().toISOString() } });
}
