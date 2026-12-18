import type { ImportantNotice } from "./types";

// In-memory important-notice store (single active banner). TODO(DB): persist.
let notices: ImportantNotice[] = [];

export function getActiveImportantNotice(now = new Date()): ImportantNotice | null {
  const t = now.getTime();
  const active = notices
    .filter((n) => n.active)
    .filter((n) => !n.startsAt || new Date(n.startsAt).getTime() <= t)
    .filter((n) => !n.expiresAt || new Date(n.expiresAt).getTime() > t)
    .sort((a, b) => +new Date(b.updatedAt || b.createdAt) - +new Date(a.updatedAt || a.createdAt))[0];
  return active ?? null;
}

export function listImportantNotices(): ImportantNotice[] {
  return [...notices].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function upsertImportantNotice(input: Partial<ImportantNotice> & { message: string }): ImportantNotice {
  const nowIso = new Date().toISOString();
  if (input.id) {
    const idx = notices.findIndex((n) => n.id === input.id);
    if (idx >= 0) {
      const updated: ImportantNotice = {
        ...notices[idx],
        ...input,
        message: input.message,
        updatedAt: nowIso,
      };
      // if activating this one, deactivate others
      if (updated.active) notices = notices.map((n) => ({ ...n, active: n.id === updated.id }));
      else notices[idx] = updated;
      notices = notices.map((n) => (n.id === updated.id ? updated : n));
      return updated;
    }
  }
  const created: ImportantNotice = {
    id: `imp_${Date.now()}`,
    message: input.message,
    linkUrl: input.linkUrl,
    linkLabel: input.linkLabel,
    active: input.active ?? true,
    startsAt: input.startsAt,
    expiresAt: input.expiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  if (created.active) notices = notices.map((n) => ({ ...n, active: false }));
  notices.unshift(created);
  return created;
}

export function deactivateImportantNotice(id: string): ImportantNotice | null {
  const idx = notices.findIndex((n) => n.id === id);
  if (idx < 0) return null;
  notices[idx] = { ...notices[idx], active: false, updatedAt: new Date().toISOString() };
  return notices[idx];
}
