import type { NotificationSettings } from "../lib/types";
import { defaultNotificationSettings } from "../lib/notification-settings";

// In-memory per-user settings (mock). TODO(DB): persist notification_settings table keyed by user_id.
const store = new Map<string, NotificationSettings>();

export function getNotificationSettings(userId: string): NotificationSettings {
  return store.get(userId) ?? { ...defaultNotificationSettings };
}

export function setNotificationSettings(userId: string, settings: NotificationSettings): NotificationSettings {
  const next = { ...settings, updatedAt: new Date().toISOString() };
  store.set(userId, next);
  return next;
}

/** Mock helper used by account deletion to clear per-user notification settings. */
export function deleteNotificationSettings(userId: string): boolean {
  return store.delete(userId);
}

/** Test helper. */
export function resetNotificationSettingsForTests(): void {
  store.clear();
}
