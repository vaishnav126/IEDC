import type { NotificationSettings } from "./types";

export const defaultNotificationSettings: NotificationSettings = {
  masterEnabled: false,
  newEvents: { push: false, inApp: true, sound: false, vibrate: false },
  eventReminders: { push: false, inApp: true, sound: false, vibrate: false, timing: "both" },
  eventChanges: { push: false, inApp: true, sound: false, vibrate: false },
  noticeBoard: { push: false, inApp: true, sound: false, vibrate: false, mode: "all" },
  certificateReady: { push: false, inApp: true, sound: false, vibrate: false },
  ideaStatusUpdates: { push: false, inApp: true, sound: false, vibrate: false },
  quietHours: { enabled: false, from: "22:00", to: "07:00" },
};

export function mergeNotificationSettings(raw: unknown): NotificationSettings {
  const d = defaultNotificationSettings;
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Partial<NotificationSettings>;
  const chan = (v: any, fallback: any) => ({
    push: typeof v?.push === "boolean" ? v.push : fallback.push,
    inApp: typeof v?.inApp === "boolean" ? v.inApp : fallback.inApp,
    sound: typeof v?.sound === "boolean" ? v.sound : fallback.sound,
    vibrate: typeof v?.vibrate === "boolean" ? v.vibrate : fallback.vibrate,
  });
  return {
    masterEnabled: typeof r.masterEnabled === "boolean" ? r.masterEnabled : d.masterEnabled,
    newEvents: chan(r.newEvents, d.newEvents),
    eventReminders: { ...chan(r.eventReminders, d.eventReminders), timing: (r.eventReminders?.timing === "1d" || r.eventReminders?.timing === "1h" || r.eventReminders?.timing === "both") ? r.eventReminders.timing : d.eventReminders.timing },
    eventChanges: chan(r.eventChanges, d.eventChanges),
    noticeBoard: { ...chan(r.noticeBoard, d.noticeBoard), mode: (r.noticeBoard?.mode === "pinned_only" ? "pinned_only" : "all") },
    certificateReady: chan(r.certificateReady, d.certificateReady),
    ideaStatusUpdates: chan(r.ideaStatusUpdates, d.ideaStatusUpdates),
    quietHours: {
      enabled: typeof r.quietHours?.enabled === "boolean" ? r.quietHours.enabled : d.quietHours.enabled,
      from: typeof r.quietHours?.from === "string" ? r.quietHours.from : d.quietHours.from,
      to: typeof r.quietHours?.to === "string" ? r.quietHours.to : d.quietHours.to,
    },
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
  };
}

export function isWithinQuietHours(settings: NotificationSettings, now = new Date()): boolean {
  if (!settings.quietHours.enabled) return false;
  const [fh, fm] = settings.quietHours.from.split(":").map(Number);
  const [th, tm] = settings.quietHours.to.split(":").map(Number);
  if ([fh,fm,th,tm].some((n) => Number.isNaN(n))) return false;
  const mins = now.getHours() * 60 + now.getMinutes();
  const from = fh * 60 + fm;
  const to = th * 60 + tm;
  if (from === to) return false;
  // overnight window supported
  return from < to ? mins >= from && mins < to : mins >= from || mins < to;
}
