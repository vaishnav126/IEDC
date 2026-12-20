import type { NotificationSettings, User } from "./types";
import { isWithinQuietHours } from "./notification-settings";
import { getNotificationSettings } from "./notification-store";

export type NotificationType =
  | "newEvents"
  | "eventReminders"
  | "eventChanges"
  | "noticeBoard"
  | "certificateReady"
  | "ideaStatusUpdates";

export type NotificationPayload = {
  type: NotificationType;
  title: string;
  body: string;
  url?: string;
  /** For noticeBoard filtering */
  pinned?: boolean;
};

type Delivery = {
  userId: string;
  channel: "push" | "inApp";
  payload: NotificationPayload;
  silent: boolean; // quiet hours / sound off
};

function wantsType(settings: NotificationSettings, type: NotificationType, payload: NotificationPayload): boolean {
  if (!settings.masterEnabled) return false;
  const pref = settings[type] as any;
  if (!pref) return false;
  if (!pref.push && !pref.inApp) return false;
  if (type === "noticeBoard" && pref.mode === "pinned_only" && !payload.pinned) return false;
  return true;
}

/**
 * Determines deliveries for a user based on their settings.
 * Real push sending is a TODO (Web Push / VAPID). This returns the delivery plan and logs it.
 */
export function planDeliveriesForUser(user: User, payload: NotificationPayload): Delivery[] {
  const settings = getNotificationSettings(user.id);
  if (!wantsType(settings, payload.type, payload)) return [];
  const pref = settings[payload.type] as any;
  const quiet = isWithinQuietHours(settings, new Date());
  const silent = quiet || (!pref.sound && !pref.vibrate);
  const out: Delivery[] = [];
  if (pref.inApp) out.push({ userId: user.id, channel: "inApp", payload, silent });
  if (pref.push) out.push({ userId: user.id, channel: "push", payload, silent });
  return out;
}

/**
 * Fan-out notification to a set of users (mock).
 * TODO(push): store in-app notifications, send web-push via VAPID to saved subscriptions.
 * TODO(db): read users + notification_settings + push_subscriptions from DB.
 */
export function notifyUsers(users: User[], payload: NotificationPayload): { planned: number } {
  let planned = 0;
  for (const user of users) {
    const deliveries = planDeliveriesForUser(user, payload);
    planned += deliveries.length;
    for (const d of deliveries) {
      // TODO(push): actually send. For now log for dev visibility.
      console.log("[notify]", d.channel, "->", user.id, payload.type, payload.title, { silent: d.silent });
    }
  }
  return { planned };
}
