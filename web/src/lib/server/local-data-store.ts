/**
 * Persistent local JSON-file DataStore under .local-data/store.json (gitignored).
 *
 * - Zero native dependencies (works on all Node versions and Windows without node-gyp).
 * - Atomic writes (temp file + rename) and serialized mutation queue.
 * - Survives server restarts.
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  mockBTechResources,
  mockCertificates,
  mockContacts,
  mockEvents,
  mockIdeas,
  mockNotices,
  mockRegistrations,
  mockUsers,
} from "../mock-data";
import type {
  AuditEntry,
  BTechResource,
  Certificate,
  Contact,
  Event,
  Idea,
  ImportantNotice,
  Notice,
  NotificationSettings,
  Payment,
  QuoteOverride,
  Registration,
} from "../types";
import { assertLocalStorageAllowed } from "./service-config";
import type {
  AuthSessionRecord,
  AuthTokenPurpose,
  AuthTokenRecord,
  DataStore,
  GameConfigRecord,
  GameScoreRecord,
  GameStatsRecord,
  ReminderSendRecord,
  StoredUser,
} from "./data-store";

const DEFAULT_GAME_IDS = [
  "word-guess",
  "mini-sudoku",
  "number-merge",
  "memory-match",
  "logic-gates",
  "tech-quiz",
] as const;

type PersistedState = {
  version: 1;
  users: StoredUser[];
  sessions: AuthSessionRecord[];
  authTokens: AuthTokenRecord[];
  notices: Notice[];
  importantNotices: ImportantNotice[];
  events: Event[];
  registrations: Registration[];
  payments: Payment[];
  certificates: Certificate[];
  contacts: Contact[];
  btechResources: BTechResource[];
  ideas: Idea[];
  quoteOverride: QuoteOverride | null;
  notificationSettings: Record<string, NotificationSettings>;
  reminderSends: ReminderSendRecord[];
  auditLog: AuditEntry[];
  gameConfigs: GameConfigRecord[];
  gameScores: GameScoreRecord[];
  gameStats: GameStatsRecord[];
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function normEmail(email: string): string {
  return email.trim().toLowerCase();
}

function createInitialState(seed: boolean): PersistedState {
  const now = new Date().toISOString();
  const gameConfigs: GameConfigRecord[] = DEFAULT_GAME_IDS.map((gameId) => ({
    gameId,
    enabled: true,
    updatedAt: now,
  }));

  if (!seed) {
    return {
      version: 1,
      users: [],
      sessions: [],
      authTokens: [],
      notices: [],
      importantNotices: [],
      events: [],
      registrations: [],
      payments: [],
      certificates: [],
      contacts: [],
      btechResources: [],
      ideas: [],
      quoteOverride: null,
      notificationSettings: {},
      reminderSends: [],
      auditLog: [],
      gameConfigs,
      gameScores: [],
      gameStats: [],
    };
  }

  return {
    version: 1,
    // Admin account is intentionally NOT seeded; admin login is env-driven.
    users: clone(mockUsers).map((u) => ({ ...u, passwordHash: null, emailVerifiedAt: u.createdAt })),
    sessions: [],
    authTokens: [],
    notices: clone(mockNotices),
    importantNotices: [],
    events: clone(mockEvents),
    registrations: clone(mockRegistrations),
    payments: [],
    certificates: clone(mockCertificates),
    contacts: clone(mockContacts),
    btechResources: clone(mockBTechResources),
    ideas: clone(mockIdeas),
    quoteOverride: null,
    notificationSettings: {},
    reminderSends: [],
    auditLog: [],
    gameConfigs,
    gameScores: [],
    gameStats: [],
  };
}

function normalizeLoadedState(raw: Partial<PersistedState> | null | undefined, seed: boolean): PersistedState {
  const empty = createInitialState(false);
  if (!raw || typeof raw !== "object") return createInitialState(seed);
  return {
    version: 1,
    users: Array.isArray(raw.users) ? raw.users : empty.users,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : empty.sessions,
    authTokens: Array.isArray(raw.authTokens) ? raw.authTokens : empty.authTokens,
    notices: Array.isArray(raw.notices) ? raw.notices : empty.notices,
    importantNotices: Array.isArray(raw.importantNotices) ? raw.importantNotices : empty.importantNotices,
    events: Array.isArray(raw.events) ? raw.events : empty.events,
    registrations: Array.isArray(raw.registrations) ? raw.registrations : empty.registrations,
    payments: Array.isArray(raw.payments) ? raw.payments : empty.payments,
    certificates: Array.isArray(raw.certificates) ? raw.certificates : empty.certificates,
    contacts: Array.isArray(raw.contacts) ? raw.contacts : empty.contacts,
    btechResources: Array.isArray(raw.btechResources) ? raw.btechResources : empty.btechResources,
    ideas: Array.isArray(raw.ideas) ? raw.ideas : empty.ideas,
    quoteOverride: raw.quoteOverride ?? null,
    notificationSettings:
      raw.notificationSettings && typeof raw.notificationSettings === "object" && !Array.isArray(raw.notificationSettings)
        ? raw.notificationSettings
        : {},
    reminderSends: Array.isArray(raw.reminderSends) ? raw.reminderSends : empty.reminderSends,
    auditLog: Array.isArray(raw.auditLog) ? raw.auditLog : empty.auditLog,
    gameConfigs: Array.isArray(raw.gameConfigs) && raw.gameConfigs.length > 0 ? raw.gameConfigs : empty.gameConfigs,
    gameScores: Array.isArray(raw.gameScores) ? raw.gameScores : empty.gameScores,
    gameStats: Array.isArray(raw.gameStats) ? raw.gameStats : empty.gameStats,
  };
}

export type LocalDataStoreOptions = {
  filePath?: string;
  dataDir?: string;
  seed?: boolean;
};

export function createLocalDataStore(opts: LocalDataStoreOptions = {}): DataStore {
  assertLocalStorageAllowed("data");
  const dir = opts.dataDir
    ? path.resolve(opts.dataDir)
    : opts.filePath
      ? path.dirname(path.resolve(opts.filePath))
      : path.resolve(process.cwd(), ".local-data");
  const filePath = opts.filePath ? path.resolve(opts.filePath) : path.join(dir, "store.json");
  const seed = opts.seed ?? true;

  let state: PersistedState | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  function ensureDir() {
    mkdirSync(path.dirname(filePath), { recursive: true });
  }

  function persist(next: PersistedState) {
    ensureDir();
    const tmp = `${filePath}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
    try {
      writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
      renameSync(tmp, filePath);
    } catch (err) {
      try {
        if (existsSync(tmp)) unlinkSync(tmp);
      } catch {
        // ignore cleanup failure
      }
      throw err;
    }
  }

  function load(): PersistedState {
    if (state) return state;
    if (existsSync(filePath)) {
      const raw = JSON.parse(readFileSync(filePath, "utf8")) as Partial<PersistedState>;
      state = normalizeLoadedState(raw, false);
    } else {
      state = createInitialState(seed);
      persist(state);
    }
    return state;
  }

  function runRead<T>(fn: (s: PersistedState) => T): Promise<T> {
    const task = queue.then(() => clone(fn(load())));
    queue = task.catch(() => {});
    return task;
  }

  function runWrite<T>(fn: (s: PersistedState) => T): Promise<T> {
    const task = queue.then(() => {
      const s = load();
      const result = fn(s);
      persist(s);
      return clone(result);
    });
    queue = task.catch(() => {});
    return task;
  }

  return {
    kind: "local",

    async healthcheck() {
      try {
        load();
        return { ok: true, kind: "local", details: filePath };
      } catch (err) {
        return {
          ok: false,
          kind: "local",
          details: err instanceof Error ? err.message : "Failed to initialize local store.",
        };
      }
    },

    users: {
      list: () => runRead((s) => s.users),
      getById: (id) => runRead((s) => s.users.find((u) => u.id === id) ?? null),
      getByEmail: (email) =>
        runRead((s) => {
          const target = normEmail(email);
          return s.users.find((u) => normEmail(u.email) === target) ?? null;
        }),
      create: (user) =>
        runWrite((s) => {
          const copy = clone(user);
          copy.email = normEmail(copy.email);
          if (s.users.some((u) => u.id === copy.id || normEmail(u.email) === copy.email)) {
            throw new Error("A user with this id or email already exists.");
          }
          s.users.push(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.users.findIndex((u) => u.id === id);
          if (idx < 0) return null;
          const updated: StoredUser = { ...s.users[idx], ...clone(patch), id };
          if (patch.email !== undefined) updated.email = normEmail(patch.email);
          s.users[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.users.findIndex((u) => u.id === id);
          if (idx < 0) return false;
          s.users.splice(idx, 1);
          return true;
        }),
    },

    sessions: {
      create: (session) =>
        runWrite((s) => {
          const copy = clone(session);
          s.sessions.push(copy);
          return copy;
        }),
      getByTokenHash: (tokenHash) =>
        runRead((s) => s.sessions.find((x) => x.tokenHash === tokenHash) ?? null),
      touch: (id, lastSeenAt) =>
        runWrite((s) => {
          const item = s.sessions.find((x) => x.id === id);
          if (item) item.lastSeenAt = lastSeenAt;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.sessions.findIndex((x) => x.id === id);
          if (idx < 0) return false;
          s.sessions.splice(idx, 1);
          return true;
        }),
      deleteByUserId: (userId) =>
        runWrite((s) => {
          const before = s.sessions.length;
          s.sessions = s.sessions.filter((x) => x.userId !== userId);
          return before - s.sessions.length;
        }),
    },

    authTokens: {
      create: (token) =>
        runWrite((s) => {
          const copy = clone(token);
          s.authTokens.push(copy);
          return copy;
        }),
      getByTokenHash: (tokenHash) =>
        runRead((s) => s.authTokens.find((t) => t.tokenHash === tokenHash) ?? null),
      markUsed: (id, usedAt) =>
        runWrite((s) => {
          const token = s.authTokens.find((t) => t.id === id);
          if (!token || token.usedAt) return false;
          token.usedAt = usedAt;
          return true;
        }),
      deleteByUserId: (userId: string, purpose?: AuthTokenPurpose) =>
        runWrite((s) => {
          const before = s.authTokens.length;
          s.authTokens = s.authTokens.filter(
            (t) => !(t.userId === userId && (!purpose || t.purpose === purpose)),
          );
          return before - s.authTokens.length;
        }),
      deleteExpiredOrUsed: (nowIso) =>
        runWrite((s) => {
          const now = Date.parse(nowIso);
          const before = s.authTokens.length;
          s.authTokens = s.authTokens.filter(
            (t) => !t.usedAt && Date.parse(t.expiresAt) > now,
          );
          return before - s.authTokens.length;
        }),
    },

    notices: {
      list: () => runRead((s) => s.notices),
      getById: (id) => runRead((s) => s.notices.find((n) => n.id === id) ?? null),
      create: (notice) =>
        runWrite((s) => {
          const copy = clone(notice);
          s.notices.unshift(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.notices.findIndex((n) => n.id === id);
          if (idx < 0) return null;
          const updated: Notice = { ...s.notices[idx], ...clone(patch), id };
          s.notices[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.notices.findIndex((n) => n.id === id);
          if (idx < 0) return false;
          s.notices.splice(idx, 1);
          return true;
        }),
    },

    importantNotices: {
      list: () =>
        runRead((s) =>
          [...s.importantNotices].sort(
            (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
          ),
        ),
      getActive: (now = new Date()) =>
        runRead((s) => {
          const t = now.getTime();
          return (
            s.importantNotices
              .filter((n) => n.active)
              .filter((n) => !n.startsAt || new Date(n.startsAt).getTime() <= t)
              .filter((n) => !n.expiresAt || new Date(n.expiresAt).getTime() > t)
              .sort(
                (a, b) =>
                  +new Date(b.updatedAt || b.createdAt) - +new Date(a.updatedAt || a.createdAt),
              )[0] ?? null
          );
        }),
      upsert: (input) =>
        runWrite((s) => {
          const nowIso = new Date().toISOString();
          if (input.id) {
            const idx = s.importantNotices.findIndex((n) => n.id === input.id);
            if (idx >= 0) {
              const updated: ImportantNotice = {
                ...s.importantNotices[idx],
                ...clone(input),
                id: s.importantNotices[idx].id,
                message: input.message,
                updatedAt: nowIso,
              };
              if (updated.active) {
                s.importantNotices = s.importantNotices.map((n) =>
                  n.id === updated.id ? updated : { ...n, active: false },
                );
              } else {
                s.importantNotices[idx] = updated;
              }
              return updated;
            }
          }
          const created: ImportantNotice = {
            id: input.id || `imp_${Date.now()}_${randomBytes(3).toString("hex")}`,
            message: input.message,
            linkUrl: input.linkUrl,
            linkLabel: input.linkLabel,
            active: input.active ?? true,
            startsAt: input.startsAt,
            expiresAt: input.expiresAt,
            createdAt: input.createdAt ?? nowIso,
            updatedAt: nowIso,
          };
          if (created.active) {
            s.importantNotices = s.importantNotices.map((n) => ({ ...n, active: false }));
          }
          s.importantNotices.unshift(created);
          return created;
        }),
      deactivate: (id) =>
        runWrite((s) => {
          const idx = s.importantNotices.findIndex((n) => n.id === id);
          if (idx < 0) return null;
          const updated: ImportantNotice = {
            ...s.importantNotices[idx],
            active: false,
            updatedAt: new Date().toISOString(),
          };
          s.importantNotices[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.importantNotices.findIndex((n) => n.id === id);
          if (idx < 0) return false;
          s.importantNotices.splice(idx, 1);
          return true;
        }),
    },

    events: {
      list: () => runRead((s) => s.events),
      getById: (id) => runRead((s) => s.events.find((e) => e.id === id) ?? null),
      create: (event) =>
        runWrite((s) => {
          const copy = clone(event);
          s.events.unshift(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.events.findIndex((e) => e.id === id);
          if (idx < 0) return null;
          const updated: Event = { ...s.events[idx], ...clone(patch), id };
          s.events[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.events.findIndex((e) => e.id === id);
          if (idx < 0) return false;
          s.events.splice(idx, 1);
          return true;
        }),
    },

    registrations: {
      list: () => runRead((s) => s.registrations),
      listByEvent: (eventId) => runRead((s) => s.registrations.filter((r) => r.eventId === eventId)),
      listByStudent: (studentId) =>
        runRead((s) => s.registrations.filter((r) => r.studentId === studentId)),
      getById: (id) => runRead((s) => s.registrations.find((r) => r.id === id) ?? null),
      create: (registration) =>
        runWrite((s) => {
          const copy = clone(registration);
          s.registrations.push(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.registrations.findIndex((r) => r.id === id);
          if (idx < 0) return null;
          const updated: Registration = { ...s.registrations[idx], ...clone(patch), id };
          s.registrations[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.registrations.findIndex((r) => r.id === id);
          if (idx < 0) return false;
          s.registrations.splice(idx, 1);
          return true;
        }),
      deleteByStudent: (studentId) =>
        runWrite((s) => {
          const before = s.registrations.length;
          s.registrations = s.registrations.filter((r) => r.studentId !== studentId);
          return before - s.registrations.length;
        }),
    },

    payments: {
      list: () => runRead((s) => s.payments),
      listByRegistration: (registrationId) =>
        runRead((s) => s.payments.filter((p) => p.registrationId === registrationId)),
      getById: (id) => runRead((s) => s.payments.find((p) => p.id === id) ?? null),
      create: (payment) =>
        runWrite((s) => {
          const copy = clone(payment);
          s.payments.push(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.payments.findIndex((p) => p.id === id);
          if (idx < 0) return null;
          const updated: Payment = { ...s.payments[idx], ...clone(patch), id };
          s.payments[idx] = updated;
          return updated;
        }),
    },

    certificates: {
      list: () => runRead((s) => s.certificates),
      listByEvent: (eventId) => runRead((s) => s.certificates.filter((c) => c.eventId === eventId)),
      listByStudent: (studentId) =>
        runRead((s) => s.certificates.filter((c) => c.studentId === studentId)),
      getById: (id) => runRead((s) => s.certificates.find((c) => c.id === id) ?? null),
      findByEventAndStudent: (eventId, studentId) =>
        runRead(
          (s) =>
            s.certificates.find((c) => c.eventId === eventId && c.studentId === studentId) ?? null,
        ),
      create: (certificate) =>
        runWrite((s) => {
          const copy = clone(certificate);
          s.certificates.unshift(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.certificates.findIndex((c) => c.id === id);
          if (idx < 0) return null;
          const updated: Certificate = { ...s.certificates[idx], ...clone(patch), id };
          s.certificates[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.certificates.findIndex((c) => c.id === id);
          if (idx < 0) return null;
          const [removed] = s.certificates.splice(idx, 1);
          return removed;
        }),
      deleteByStudent: (studentId) =>
        runWrite((s) => {
          const before = s.certificates.length;
          s.certificates = s.certificates.filter((c) => c.studentId !== studentId);
          return before - s.certificates.length;
        }),
    },

    contacts: {
      list: () => runRead((s) => s.contacts),
      getById: (id) => runRead((s) => s.contacts.find((c) => c.id === id) ?? null),
      create: (contact) =>
        runWrite((s) => {
          const copy = clone(contact);
          s.contacts.push(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.contacts.findIndex((c) => c.id === id);
          if (idx < 0) return null;
          const updated: Contact = { ...s.contacts[idx], ...clone(patch), id };
          s.contacts[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.contacts.findIndex((c) => c.id === id);
          if (idx < 0) return false;
          s.contacts.splice(idx, 1);
          return true;
        }),
    },

    btechResources: {
      list: () => runRead((s) => s.btechResources),
      getById: (id) => runRead((s) => s.btechResources.find((r) => r.id === id) ?? null),
      create: (resource) =>
        runWrite((s) => {
          const copy = clone(resource);
          s.btechResources.push(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.btechResources.findIndex((r) => r.id === id);
          if (idx < 0) return null;
          const updated: BTechResource = { ...s.btechResources[idx], ...clone(patch), id };
          s.btechResources[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.btechResources.findIndex((r) => r.id === id);
          if (idx < 0) return false;
          s.btechResources.splice(idx, 1);
          return true;
        }),
    },

    ideas: {
      list: () => runRead((s) => s.ideas),
      listByCreator: (userId) => runRead((s) => s.ideas.filter((i) => i.createdBy === userId)),
      getById: (id) => runRead((s) => s.ideas.find((i) => i.id === id) ?? null),
      create: (idea) =>
        runWrite((s) => {
          const copy = clone(idea);
          s.ideas.unshift(copy);
          return copy;
        }),
      update: (id, patch) =>
        runWrite((s) => {
          const idx = s.ideas.findIndex((i) => i.id === id);
          if (idx < 0) return null;
          const updated: Idea = { ...s.ideas[idx], ...clone(patch), id };
          s.ideas[idx] = updated;
          return updated;
        }),
      delete: (id) =>
        runWrite((s) => {
          const idx = s.ideas.findIndex((i) => i.id === id);
          if (idx < 0) return false;
          s.ideas.splice(idx, 1);
          return true;
        }),
      deleteByCreator: (userId) =>
        runWrite((s) => {
          const before = s.ideas.length;
          s.ideas = s.ideas.filter((i) => i.createdBy !== userId);
          return before - s.ideas.length;
        }),
    },

    quoteOverride: {
      get: () => runRead((s) => s.quoteOverride),
      set: (input) =>
        runWrite((s) => {
          const next: QuoteOverride = {
            ...clone(input),
            updatedAt: input.updatedAt ?? new Date().toISOString(),
          };
          s.quoteOverride = next;
          return next;
        }),
      clear: () =>
        runWrite((s) => {
          const had = s.quoteOverride !== null;
          s.quoteOverride = null;
          return had;
        }),
    },

    notificationSettings: {
      get: (userId) => runRead((s) => s.notificationSettings[userId] ?? null),
      set: (userId, settings) =>
        runWrite((s) => {
          const next: NotificationSettings = {
            ...clone(settings),
            updatedAt: new Date().toISOString(),
          };
          s.notificationSettings[userId] = next;
          return next;
        }),
      delete: (userId) =>
        runWrite((s) => {
          if (!(userId in s.notificationSettings)) return false;
          delete s.notificationSettings[userId];
          return true;
        }),
    },

    reminderSends: {
      hasSent: (eventId, userId, reminderKey) =>
        runRead((s) =>
          s.reminderSends.some(
            (r) => r.eventId === eventId && r.userId === userId && r.reminderKey === reminderKey,
          ),
        ),
      recordSent: (input) =>
        runWrite((s) => {
          const existing = s.reminderSends.find(
            (r) =>
              r.eventId === input.eventId &&
              r.userId === input.userId &&
              r.reminderKey === input.reminderKey,
          );
          if (existing) return { created: false, record: existing };
          const record: ReminderSendRecord = {
            eventId: input.eventId,
            userId: input.userId,
            reminderKey: input.reminderKey,
            sentAt: input.sentAt ?? new Date().toISOString(),
          };
          s.reminderSends.unshift(record);
          return { created: true, record };
        }),
      list: (limit = 200) =>
        runRead((s) =>
          [...s.reminderSends]
            .sort((a, b) => +new Date(b.sentAt) - +new Date(a.sentAt))
            .slice(0, Math.max(1, Math.min(1000, Math.floor(limit)))),
        ),
    },

    auditLog: {
      append: (entry) =>
        runWrite((s) => {
          const copy = clone(entry);
          s.auditLog.unshift(copy);
          if (s.auditLog.length > 5000) s.auditLog = s.auditLog.slice(0, 5000);
          return copy;
        }),
      list: (opts) =>
        runRead((s) => {
          const type = (opts?.type || "").trim();
          const limit =
            typeof opts?.limit === "number" && Number.isFinite(opts.limit) && opts.limit > 0
              ? Math.min(500, Math.floor(opts.limit))
              : 200;
          const filtered = type ? s.auditLog.filter((e) => e.type === type) : s.auditLog;
          return [...filtered]
            .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
            .slice(0, limit);
        }),
      listTypes: () =>
        runRead((s) => Array.from(new Set(s.auditLog.map((e) => e.type))).sort()),
    },

    games: {
      listConfigs: () => runRead((s) => s.gameConfigs),
      getConfig: (gameId) => runRead((s) => s.gameConfigs.find((c) => c.gameId === gameId) ?? null),
      setConfig: (gameId, enabled, updatedAt) =>
        runWrite((s) => {
          const next: GameConfigRecord = {
            gameId,
            enabled,
            updatedAt: updatedAt ?? new Date().toISOString(),
          };
          const idx = s.gameConfigs.findIndex((c) => c.gameId === gameId);
          if (idx >= 0) s.gameConfigs[idx] = next;
          else s.gameConfigs.push(next);
          return next;
        }),
      listScores: (gameId, limit) =>
        runRead((s) => {
          let rows = gameId ? s.gameScores.filter((r) => r.gameId === gameId) : s.gameScores;
          rows = [...rows].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
          if (typeof limit === "number" && limit > 0) rows = rows.slice(0, Math.floor(limit));
          return rows;
        }),
      addScore: (score) =>
        runWrite((s) => {
          const copy = clone(score);
          s.gameScores.push(copy);
          return copy;
        }),
      deleteScore: (gameId, scoreId) =>
        runWrite((s) => {
          const idx = s.gameScores.findIndex((r) => r.gameId === gameId && r.id === scoreId);
          if (idx < 0) return false;
          s.gameScores.splice(idx, 1);
          return true;
        }),
      deleteScoresByGame: (gameId) =>
        runWrite((s) => {
          const before = s.gameScores.length;
          s.gameScores = s.gameScores.filter((r) => r.gameId !== gameId);
          return before - s.gameScores.length;
        }),
      listStats: (userId) =>
        runRead((s) => (userId ? s.gameStats.filter((r) => r.userId === userId) : s.gameStats)),
      getStats: (userId, gameId) =>
        runRead(
          (s) => s.gameStats.find((r) => r.userId === userId && r.gameId === gameId) ?? null,
        ),
      upsertStats: (stats) =>
        runWrite((s) => {
          const copy = clone(stats);
          const idx = s.gameStats.findIndex(
            (r) => r.userId === copy.userId && r.gameId === copy.gameId,
          );
          if (idx >= 0) s.gameStats[idx] = copy;
          else s.gameStats.push(copy);
          return copy;
        }),
    },
  };
}
