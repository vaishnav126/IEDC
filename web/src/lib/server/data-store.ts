/**
 * Unified server-side DataStore interface for all IEDC Connect entities.
 *
 * Implementations:
 * - LocalDataStore (default when SUPABASE_* vars are blank): JSON file under .local-data/
 * - SupabaseDataStore (when all SUPABASE_* vars are set): Supabase PostgREST API
 *
 * Admin login stays env-driven (ADMIN_PASSWORD + SESSION_SECRET) regardless of adapter.
 */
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
  User,
} from "../types";

export type DataStoreKind = "local" | "supabase";

/** User record inside the data store (includes server-only auth fields). */
export type StoredUser = User & {
  passwordHash?: string | null;
  emailVerifiedAt?: string | null;
};

/** Strips server-only fields before returning a user to the browser. */
export function toPublicUser(user: StoredUser): User {
  const copy = { ...user };
  delete copy.passwordHash;
  delete copy.emailVerifiedAt;
  return copy;
}

export type AuthSessionRecord = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
  lastSeenAt?: string | null;
  ip?: string | null;
  userAgent?: string | null;
};

export type AuthTokenPurpose = "email_verify" | "password_reset";

export type AuthTokenRecord = {
  id: string;
  userId: string;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  expiresAt: string;
  usedAt?: string | null;
  createdAt: string;
};

export type ReminderSendRecord = {
  eventId: string;
  userId: string;
  reminderKey: string;
  sentAt: string;
};

export type GameConfigRecord = {
  gameId: string;
  enabled: boolean;
  updatedAt: string;
};

export type GameScoreRecord = {
  id: string;
  userId: string;
  gameId: string;
  mode: string | null;
  size: string | null;
  score: number | null;
  timeMs: number | null;
  won: boolean | null;
  moves: number | null;
  attempts: number | null;
  level: number | null;
  dailyDateKey: string | null;
  meta?: Record<string, unknown>;
  createdAt: string;
};

export type GameStatsRecord = {
  userId: string;
  gameId: string;
  played: number;
  wins: number;
  bestScore: number | null;
  bestTimeMs: number | null;
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate: string | null;
  lastWinDate: string | null;
  updatedAt: string;
};

export interface DataStore {
  readonly kind: DataStoreKind;

  healthcheck(): Promise<{ ok: boolean; kind: DataStoreKind; details?: string }>;

  users: {
    list(): Promise<StoredUser[]>;
    getById(id: string): Promise<StoredUser | null>;
    getByEmail(email: string): Promise<StoredUser | null>;
    create(user: StoredUser): Promise<StoredUser>;
    update(id: string, patch: Partial<StoredUser>): Promise<StoredUser | null>;
    delete(id: string): Promise<boolean>;
  };

  sessions: {
    create(session: AuthSessionRecord): Promise<AuthSessionRecord>;
    getByTokenHash(tokenHash: string): Promise<AuthSessionRecord | null>;
    touch(id: string, lastSeenAt: string): Promise<void>;
    delete(id: string): Promise<boolean>;
    deleteByUserId(userId: string): Promise<number>;
  };

  authTokens: {
    create(token: AuthTokenRecord): Promise<AuthTokenRecord>;
    getByTokenHash(tokenHash: string): Promise<AuthTokenRecord | null>;
    markUsed(id: string, usedAt: string): Promise<boolean>;
    deleteByUserId(userId: string, purpose?: AuthTokenPurpose): Promise<number>;
    deleteExpiredOrUsed(nowIso: string): Promise<number>;
  };

  notices: {
    list(): Promise<Notice[]>;
    getById(id: string): Promise<Notice | null>;
    create(notice: Notice): Promise<Notice>;
    update(id: string, patch: Partial<Notice>): Promise<Notice | null>;
    delete(id: string): Promise<boolean>;
  };

  importantNotices: {
    list(): Promise<ImportantNotice[]>;
    getActive(now?: Date): Promise<ImportantNotice | null>;
    upsert(input: Partial<ImportantNotice> & { message: string }): Promise<ImportantNotice>;
    deactivate(id: string): Promise<ImportantNotice | null>;
    delete(id: string): Promise<boolean>;
  };

  events: {
    list(): Promise<Event[]>;
    getById(id: string): Promise<Event | null>;
    create(event: Event): Promise<Event>;
    update(id: string, patch: Partial<Event>): Promise<Event | null>;
    delete(id: string): Promise<boolean>;
  };

  registrations: {
    list(): Promise<Registration[]>;
    listByEvent(eventId: string): Promise<Registration[]>;
    listByStudent(studentId: string): Promise<Registration[]>;
    getById(id: string): Promise<Registration | null>;
    create(registration: Registration): Promise<Registration>;
    update(id: string, patch: Partial<Registration>): Promise<Registration | null>;
    delete(id: string): Promise<boolean>;
    deleteByStudent(studentId: string): Promise<number>;
  };

  payments: {
    list(): Promise<Payment[]>;
    listByRegistration(registrationId: string): Promise<Payment[]>;
    getById(id: string): Promise<Payment | null>;
    create(payment: Payment): Promise<Payment>;
    update(id: string, patch: Partial<Payment>): Promise<Payment | null>;
  };

  certificates: {
    list(): Promise<Certificate[]>;
    listByEvent(eventId: string): Promise<Certificate[]>;
    listByStudent(studentId: string): Promise<Certificate[]>;
    getById(id: string): Promise<Certificate | null>;
    findByEventAndStudent(eventId: string, studentId: string): Promise<Certificate | null>;
    create(certificate: Certificate): Promise<Certificate>;
    update(id: string, patch: Partial<Certificate>): Promise<Certificate | null>;
    delete(id: string): Promise<Certificate | null>;
    deleteByStudent(studentId: string): Promise<number>;
  };

  contacts: {
    list(): Promise<Contact[]>;
    getById(id: string): Promise<Contact | null>;
    create(contact: Contact): Promise<Contact>;
    update(id: string, patch: Partial<Contact>): Promise<Contact | null>;
    delete(id: string): Promise<boolean>;
  };

  btechResources: {
    list(): Promise<BTechResource[]>;
    getById(id: string): Promise<BTechResource | null>;
    create(resource: BTechResource): Promise<BTechResource>;
    update(id: string, patch: Partial<BTechResource>): Promise<BTechResource | null>;
    delete(id: string): Promise<boolean>;
  };

  ideas: {
    list(): Promise<Idea[]>;
    listByCreator(userId: string): Promise<Idea[]>;
    getById(id: string): Promise<Idea | null>;
    create(idea: Idea): Promise<Idea>;
    update(id: string, patch: Partial<Idea>): Promise<Idea | null>;
    delete(id: string): Promise<boolean>;
    deleteByCreator(userId: string): Promise<number>;
  };

  quoteOverride: {
    get(): Promise<QuoteOverride | null>;
    set(input: Omit<QuoteOverride, "updatedAt"> & { updatedAt?: string }): Promise<QuoteOverride>;
    clear(): Promise<boolean>;
  };

  notificationSettings: {
    get(userId: string): Promise<NotificationSettings | null>;
    set(userId: string, settings: NotificationSettings): Promise<NotificationSettings>;
    delete(userId: string): Promise<boolean>;
  };

  reminderSends: {
    hasSent(eventId: string, userId: string, reminderKey: string): Promise<boolean>;
    recordSent(record: Omit<ReminderSendRecord, "sentAt"> & { sentAt?: string }): Promise<{ created: boolean; record: ReminderSendRecord }>;
    list(limit?: number): Promise<ReminderSendRecord[]>;
  };

  auditLog: {
    append(entry: AuditEntry): Promise<AuditEntry>;
    list(opts?: { type?: string; limit?: number }): Promise<AuditEntry[]>;
    listTypes(): Promise<string[]>;
  };

  games: {
    listConfigs(): Promise<GameConfigRecord[]>;
    getConfig(gameId: string): Promise<GameConfigRecord | null>;
    setConfig(gameId: string, enabled: boolean, updatedAt?: string): Promise<GameConfigRecord>;
    listScores(gameId?: string, limit?: number): Promise<GameScoreRecord[]>;
    addScore(score: GameScoreRecord): Promise<GameScoreRecord>;
    deleteScore(gameId: string, scoreId: string): Promise<boolean>;
    deleteScoresByGame(gameId: string): Promise<number>;
    listStats(userId?: string): Promise<GameStatsRecord[]>;
    getStats(userId: string, gameId: string): Promise<GameStatsRecord | null>;
    upsertStats(stats: GameStatsRecord): Promise<GameStatsRecord>;
  };
}
