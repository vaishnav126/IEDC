/**
 * Supabase PostgREST DataStore adapter.
 *
 * Uses SUPABASE_URL + SUPABASE_SECRET_KEY (server-only, never NEXT_PUBLIC_).
 * Works with both modern `sb_secret_...` keys and legacy `service_role` JWT keys.
 * Zero extra SDK dependencies — uses standard fetch against /rest/v1/.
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
} from "../types";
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
import type { SupabaseConfig } from "./service-config";

type Row = Record<string, unknown>;

function isJwtLike(key: string): boolean {
  return key.split(".").length === 3;
}

function asStr(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

function asNum(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function enc(val: string): string {
  return encodeURIComponent(val);
}

// ---------------- Row mappers ----------------

function userFromRow(r: Row): StoredUser {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: asStr(r.phone),
    rollNo: asStr(r.roll_no),
    department: asStr(r.department),
    year: asStr(r.year),
    semester: asStr(r.semester),
    college: asStr(r.college),
    avatarUrl: asStr(r.avatar_url),
    photoUrl: asStr(r.photo_url),
    role: (r.role as StoredUser["role"]) ?? "student",
    post: (r.post as StoredUser["post"]) ?? "student",
    showOnLeaderboard: typeof r.show_on_leaderboard === "boolean" ? r.show_on_leaderboard : true,
    passwordHash: typeof r.password_hash === "string" ? r.password_hash : null,
    emailVerifiedAt: typeof r.email_verified_at === "string" ? r.email_verified_at : null,
    createdAt: String(r.created_at),
  };
}

function userToRow(u: Partial<StoredUser>): Row {
  const out: Row = {};
  if (u.id !== undefined) out.id = u.id;
  if (u.name !== undefined) out.name = u.name;
  if (u.email !== undefined) out.email = u.email.trim().toLowerCase();
  if ("phone" in u) out.phone = u.phone ?? null;
  if ("rollNo" in u) out.roll_no = u.rollNo ?? null;
  if ("department" in u) out.department = u.department ?? null;
  if ("year" in u) out.year = u.year ?? null;
  if ("semester" in u) out.semester = u.semester ?? null;
  if ("college" in u) out.college = u.college ?? null;
  if ("avatarUrl" in u) out.avatar_url = u.avatarUrl ?? null;
  if ("photoUrl" in u) out.photo_url = u.photoUrl ?? null;
  if (u.role !== undefined) out.role = u.role;
  if (u.post !== undefined) out.post = u.post;
  if ("showOnLeaderboard" in u) out.show_on_leaderboard = u.showOnLeaderboard ?? true;
  if ("passwordHash" in u) out.password_hash = u.passwordHash ?? null;
  if ("emailVerifiedAt" in u) out.email_verified_at = u.emailVerifiedAt ?? null;
  if (u.createdAt !== undefined) out.created_at = u.createdAt;
  return out;
}

function sessionFromRow(r: Row): AuthSessionRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    tokenHash: String(r.token_hash),
    expiresAt: String(r.expires_at),
    createdAt: String(r.created_at),
    lastSeenAt: typeof r.last_seen_at === "string" ? r.last_seen_at : null,
    ip: typeof r.ip === "string" ? r.ip : null,
    userAgent: typeof r.user_agent === "string" ? r.user_agent : null,
  };
}

function authTokenFromRow(r: Row): AuthTokenRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    purpose: r.purpose as AuthTokenPurpose,
    tokenHash: String(r.token_hash),
    expiresAt: String(r.expires_at),
    usedAt: typeof r.used_at === "string" ? r.used_at : null,
    createdAt: String(r.created_at),
  };
}

function noticeFromRow(r: Row): Notice {
  return {
    id: String(r.id),
    title: String(r.title),
    body: String(r.body),
    category: (r.category as Notice["category"]) ?? "general",
    date: asStr(r.date),
    postedBy: asStr(r.posted_by),
    pinned: Boolean(r.pinned),
    attachmentUrl: asStr(r.attachment_url),
    attachmentName: asStr(r.attachment_name),
    createdAt: String(r.created_at),
    updatedAt: asStr(r.updated_at),
  };
}

function noticeToRow(n: Partial<Notice>): Row {
  const out: Row = {};
  if (n.id !== undefined) out.id = n.id;
  if (n.title !== undefined) out.title = n.title;
  if (n.body !== undefined) out.body = n.body;
  if (n.category !== undefined) out.category = n.category;
  if ("date" in n) out.date = n.date ?? null;
  if ("postedBy" in n) out.posted_by = n.postedBy ?? null;
  if (n.pinned !== undefined) out.pinned = n.pinned;
  if ("attachmentUrl" in n) out.attachment_url = n.attachmentUrl ?? null;
  if ("attachmentName" in n) out.attachment_name = n.attachmentName ?? null;
  if (n.createdAt !== undefined) out.created_at = n.createdAt;
  if ("updatedAt" in n) out.updated_at = n.updatedAt ?? null;
  return out;
}

function importantNoticeFromRow(r: Row): ImportantNotice {
  return {
    id: String(r.id),
    message: String(r.message),
    linkUrl: asStr(r.link_url),
    linkLabel: asStr(r.link_label),
    active: Boolean(r.active),
    startsAt: asStr(r.starts_at),
    expiresAt: asStr(r.expires_at),
    createdAt: String(r.created_at),
    updatedAt: asStr(r.updated_at),
  };
}

function eventFromRow(r: Row): Event {
  return {
    id: String(r.id),
    title: String(r.title),
    description: String(r.description ?? ""),
    type: (r.type as Event["type"]) ?? "other",
    date: String(r.date),
    startAt: asStr(r.start_at),
    endAt: asStr(r.end_at),
    venue: String(r.venue ?? ""),
    mode: (r.mode as Event["mode"]) ?? "offline",
    posterUrl: asStr(r.poster_url),
    registrationDeadline: asStr(r.registration_deadline),
    capacity: asNum(r.capacity),
    registeredCount: asNum(r.registered_count) ?? 0,
    registrationOpen: Boolean(r.registration_open),
    organizer: asStr(r.organizer),
    eligibility: asStr(r.eligibility),
    certificateAvailable: Boolean(r.certificate_available),
    contactName: asStr(r.contact_name),
    contactPhone: asStr(r.contact_phone),
    fee: asNum(r.fee) ?? 0,
    createdAt: asStr(r.created_at),
    updatedAt: asStr(r.updated_at),
  };
}

function eventToRow(e: Partial<Event>): Row {
  const out: Row = {};
  if (e.id !== undefined) out.id = e.id;
  if (e.title !== undefined) out.title = e.title;
  if (e.description !== undefined) out.description = e.description;
  if (e.type !== undefined) out.type = e.type;
  if (e.date !== undefined) out.date = e.date;
  if ("startAt" in e) out.start_at = e.startAt ?? null;
  if ("endAt" in e) out.end_at = e.endAt ?? null;
  if (e.venue !== undefined) out.venue = e.venue;
  if (e.mode !== undefined) out.mode = e.mode;
  if ("posterUrl" in e) out.poster_url = e.posterUrl ?? null;
  if ("registrationDeadline" in e) out.registration_deadline = e.registrationDeadline ?? null;
  if ("capacity" in e) out.capacity = e.capacity ?? null;
  if (e.registeredCount !== undefined) out.registered_count = e.registeredCount;
  if (e.registrationOpen !== undefined) out.registration_open = e.registrationOpen;
  if ("organizer" in e) out.organizer = e.organizer ?? null;
  if ("eligibility" in e) out.eligibility = e.eligibility ?? null;
  if (e.certificateAvailable !== undefined) out.certificate_available = e.certificateAvailable;
  if ("contactName" in e) out.contact_name = e.contactName ?? null;
  if ("contactPhone" in e) out.contact_phone = e.contactPhone ?? null;
  if (e.fee !== undefined) out.fee = e.fee;
  if (e.createdAt !== undefined) out.created_at = e.createdAt;
  if ("updatedAt" in e) out.updated_at = e.updatedAt ?? null;
  return out;
}

function registrationFromRow(r: Row): Registration {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    studentId: String(r.student_id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone ?? ""),
    rollNo: String(r.roll_no ?? ""),
    department: String(r.department ?? ""),
    year: String(r.year ?? ""),
    college: asStr(r.college),
    semester: asStr(r.semester),
    answers: (r.answers as Record<string, string> | undefined) ?? undefined,
    status: r.status as Registration["status"],
    attendance: r.attendance as Registration["attendance"],
    registeredAt: String(r.registered_at),
  };
}

function registrationToRow(x: Partial<Registration>): Row {
  const out: Row = {};
  if (x.id !== undefined) out.id = x.id;
  if (x.eventId !== undefined) out.event_id = x.eventId;
  if (x.studentId !== undefined) out.student_id = x.studentId;
  if (x.name !== undefined) out.name = x.name;
  if (x.email !== undefined) out.email = x.email;
  if (x.phone !== undefined) out.phone = x.phone;
  if (x.rollNo !== undefined) out.roll_no = x.rollNo;
  if (x.department !== undefined) out.department = x.department;
  if (x.year !== undefined) out.year = x.year;
  if ("college" in x) out.college = x.college ?? null;
  if ("semester" in x) out.semester = x.semester ?? null;
  if (x.answers !== undefined) out.answers = x.answers;
  if (x.status !== undefined) out.status = x.status;
  if (x.attendance !== undefined) out.attendance = x.attendance;
  if (x.registeredAt !== undefined) out.registered_at = x.registeredAt;
  return out;
}

function paymentFromRow(r: Row): Payment {
  return {
    id: String(r.id),
    registrationId: String(r.registration_id),
    amount: asNum(r.amount) ?? 0,
    currency: "INR",
    gateway: r.gateway as Payment["gateway"],
    gatewayReference: asStr(r.gateway_reference),
    status: r.status as Payment["status"],
    createdAt: String(r.created_at),
    updatedAt: asStr(r.updated_at),
  };
}

function certificateFromRow(r: Row): Certificate {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    studentId: String(r.student_id),
    registrationId: asStr(r.registration_id),
    eventTitle: String(r.event_title),
    studentName: String(r.student_name),
    issuedAt: asStr(r.issued_at),
    certificateUrl: asStr(r.certificate_url),
    status: r.status as Certificate["status"],
  };
}

function contactFromRow(r: Row): Contact {
  return {
    id: String(r.id),
    name: String(r.name),
    role: String(r.role),
    group: r.group as Contact["group"],
    department: asStr(r.department),
    phone: asStr(r.phone),
    email: asStr(r.email),
    photoUrl: asStr(r.photo_url),
    socials: Array.isArray(r.socials) ? (r.socials as Contact["socials"]) : undefined,
    order: asNum(r.sort_order),
  };
}

function contactToRow(c: Partial<Contact>): Row {
  const out: Row = {};
  if (c.id !== undefined) out.id = c.id;
  if (c.name !== undefined) out.name = c.name;
  if (c.role !== undefined) out.role = c.role;
  if (c.group !== undefined) out.group = c.group;
  if ("department" in c) out.department = c.department ?? null;
  if ("phone" in c) out.phone = c.phone ?? null;
  if ("email" in c) out.email = c.email ?? null;
  if ("photoUrl" in c) out.photo_url = c.photoUrl ?? null;
  if ("socials" in c) out.socials = c.socials ?? [];
  if ("order" in c) out.sort_order = c.order ?? 0;
  return out;
}

function btechFromRow(r: Row): BTechResource {
  return {
    id: String(r.id),
    category: r.category as BTechResource["category"],
    title: String(r.title),
    description: asStr(r.description),
    department: asStr(r.department),
    semester: asStr(r.semester),
    url: asStr(r.url),
    fileUrl: asStr(r.file_url),
    updatedAt: String(r.updated_at),
  };
}

function btechToRow(b: Partial<BTechResource>): Row {
  const out: Row = {};
  if (b.id !== undefined) out.id = b.id;
  if (b.category !== undefined) out.category = b.category;
  if (b.title !== undefined) out.title = b.title;
  if ("description" in b) out.description = b.description ?? null;
  if ("department" in b) out.department = b.department ?? null;
  if ("semester" in b) out.semester = b.semester ?? null;
  if ("url" in b) out.url = b.url ?? null;
  if ("fileUrl" in b) out.file_url = b.fileUrl ?? null;
  if (b.updatedAt !== undefined) out.updated_at = b.updatedAt;
  return out;
}

function ideaFromRow(r: Row): Idea {
  return {
    id: String(r.id),
    title: String(r.title),
    description: String(r.description),
    status: r.status as Idea["status"],
    createdBy: String(r.created_by_user_id),
    createdByName: asStr(r.created_by_name),
    createdAt: String(r.created_at),
    updatedAt: asStr(r.updated_at),
    reviewNote: asStr(r.review_note),
  };
}

function quoteFromRow(r: Row): QuoteOverride {
  return {
    text: String(r.text),
    attribution: String(r.attribution ?? ""),
    startsAt: asStr(r.starts_at),
    endsAt: asStr(r.ends_at),
    updatedAt: String(r.updated_at),
  };
}

function reminderFromRow(r: Row): ReminderSendRecord {
  return {
    eventId: String(r.event_id),
    userId: String(r.user_id),
    reminderKey: String(r.reminder_key),
    sentAt: String(r.sent_at),
  };
}

function auditFromRow(r: Row): AuditEntry {
  return {
    id: String(r.id),
    type: r.type as AuditEntry["type"],
    action: String(r.action),
    summary: String(r.summary),
    actorId: asStr(r.actor_id),
    actorName: asStr(r.actor_name),
    targetId: asStr(r.target_id),
    targetType: asStr(r.target_type),
    meta: (r.meta as Record<string, unknown> | undefined) ?? undefined,
    createdAt: String(r.created_at),
  };
}

function gameConfigFromRow(r: Row): GameConfigRecord {
  return {
    gameId: String(r.game_id),
    enabled: Boolean(r.enabled),
    updatedAt: String(r.updated_at),
  };
}

function gameScoreFromRow(r: Row): GameScoreRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    gameId: String(r.game_id),
    mode: typeof r.mode === "string" ? r.mode : null,
    size: typeof r.size === "string" ? r.size : null,
    score: asNum(r.score) ?? null,
    timeMs: asNum(r.time_ms) ?? null,
    won: typeof r.won === "boolean" ? r.won : null,
    moves: asNum(r.moves) ?? null,
    attempts: asNum(r.attempts) ?? null,
    level: asNum(r.level) ?? null,
    dailyDateKey: typeof r.daily_date_key === "string" ? r.daily_date_key : null,
    meta: (r.meta as Record<string, unknown> | undefined) ?? undefined,
    createdAt: String(r.created_at),
  };
}

function gameStatsFromRow(r: Row): GameStatsRecord {
  return {
    userId: String(r.user_id),
    gameId: String(r.game_id),
    played: asNum(r.played) ?? 0,
    wins: asNum(r.wins) ?? 0,
    bestScore: asNum(r.best_score) ?? null,
    bestTimeMs: asNum(r.best_time_ms) ?? null,
    currentStreak: asNum(r.current_streak) ?? 0,
    bestStreak: asNum(r.best_streak) ?? 0,
    lastPlayedDate: typeof r.last_played_date === "string" ? r.last_played_date : null,
    lastWinDate: typeof r.last_win_date === "string" ? r.last_win_date : null,
    updatedAt: String(r.updated_at),
  };
}

export function createSupabaseDataStore(config: SupabaseConfig): DataStore {
  const baseUrl = `${config.url}/rest/v1`;

  function buildHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      apikey: config.secretKey,
      "Content-Type": "application/json",
      ...extra,
    };
    if (isJwtLike(config.secretKey)) {
      headers.Authorization = `Bearer ${config.secretKey}`;
    }
    return headers;
  }

  async function rest<T>(
    pathAndQuery: string,
    init: { method?: string; body?: unknown; prefer?: string } = {},
  ): Promise<T> {
    const headers = buildHeaders(init.prefer ? { Prefer: init.prefer } : undefined);
    const res = await fetch(`${baseUrl}/${pathAndQuery}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });

    const text = await res.text();
    if (!res.ok) {
      let detail = text.slice(0, 300);
      try {
        const parsed = JSON.parse(text) as { message?: string; hint?: string };
        detail = [parsed.message, parsed.hint].filter(Boolean).join(" — ") || detail;
      } catch {
        // leave raw truncated text
      }
      // Never leak SUPABASE_SECRET_KEY in error messages.
      detail = detail.replaceAll(config.secretKey, "[REDACTED]");
      throw new Error(`Supabase request failed (${res.status}): ${detail}`);
    }

    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  return {
    kind: "supabase",

    async healthcheck() {
      try {
        await rest<Row[]>("game_config?select=game_id&limit=1");
        return { ok: true, kind: "supabase", details: config.url };
      } catch (err) {
        return {
          ok: false,
          kind: "supabase",
          details: err instanceof Error ? err.message : "Supabase healthcheck failed.",
        };
      }
    },

    users: {
      async list() {
        const rows = await rest<Row[]>("users?select=*&order=name.asc");
        return rows.map(userFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`users?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? userFromRow(rows[0]) : null;
      },
      async getByEmail(email) {
        const rows = await rest<Row[]>(
          `users?select=*&email=eq.${enc(email.trim().toLowerCase())}&limit=1`,
        );
        return rows[0] ? userFromRow(rows[0]) : null;
      },
      async create(user) {
        const rows = await rest<Row[]>("users", {
          method: "POST",
          body: userToRow(user),
          prefer: "return=representation",
        });
        return userFromRow(rows[0]);
      },
      async update(id, patch) {
        const rows = await rest<Row[]>(`users?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: userToRow(patch),
          prefer: "return=representation",
        });
        return rows[0] ? userFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`users?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    sessions: {
      async create(session) {
        const rows = await rest<Row[]>("sessions", {
          method: "POST",
          body: {
            id: session.id,
            user_id: session.userId,
            token_hash: session.tokenHash,
            expires_at: session.expiresAt,
            created_at: session.createdAt,
            last_seen_at: session.lastSeenAt ?? null,
            ip: session.ip ?? null,
            user_agent: session.userAgent ?? null,
          },
          prefer: "return=representation",
        });
        return sessionFromRow(rows[0]);
      },
      async getByTokenHash(tokenHash) {
        const rows = await rest<Row[]>(
          `sessions?select=*&token_hash=eq.${enc(tokenHash)}&limit=1`,
        );
        return rows[0] ? sessionFromRow(rows[0]) : null;
      },
      async touch(id, lastSeenAt) {
        await rest(`sessions?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: { last_seen_at: lastSeenAt },
        });
      },
      async delete(id) {
        const rows = await rest<Row[]>(`sessions?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
      async deleteByUserId(userId) {
        const rows = await rest<Row[]>(`sessions?user_id=eq.${enc(userId)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length;
      },
    },

    authTokens: {
      async create(token) {
        const rows = await rest<Row[]>("auth_tokens", {
          method: "POST",
          body: {
            id: token.id,
            user_id: token.userId,
            purpose: token.purpose,
            token_hash: token.tokenHash,
            expires_at: token.expiresAt,
            used_at: token.usedAt ?? null,
            created_at: token.createdAt,
          },
          prefer: "return=representation",
        });
        return authTokenFromRow(rows[0]);
      },
      async getByTokenHash(tokenHash) {
        const rows = await rest<Row[]>(
          `auth_tokens?select=*&token_hash=eq.${enc(tokenHash)}&limit=1`,
        );
        return rows[0] ? authTokenFromRow(rows[0]) : null;
      },
      async markUsed(id, usedAt) {
        const rows = await rest<Row[]>(
          `auth_tokens?id=eq.${enc(id)}&used_at=is.null`,
          {
            method: "PATCH",
            body: { used_at: usedAt },
            prefer: "return=representation",
          },
        );
        return rows.length > 0;
      },
      async deleteByUserId(userId, purpose) {
        const q = purpose
          ? `auth_tokens?user_id=eq.${enc(userId)}&purpose=eq.${enc(purpose)}`
          : `auth_tokens?user_id=eq.${enc(userId)}`;
        const rows = await rest<Row[]>(q, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length;
      },
      async deleteExpiredOrUsed(nowIso) {
        const rows = await rest<Row[]>(
          `auth_tokens?or=(used_at.not.is.null,expires_at.lte.${enc(nowIso)})`,
          {
            method: "DELETE",
            prefer: "return=representation",
          },
        );
        return rows.length;
      },
    },

    notices: {
      async list() {
        const rows = await rest<Row[]>("notices?select=*&order=pinned.desc,created_at.desc");
        return rows.map(noticeFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`notices?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? noticeFromRow(rows[0]) : null;
      },
      async create(notice) {
        const rows = await rest<Row[]>("notices", {
          method: "POST",
          body: noticeToRow(notice),
          prefer: "return=representation",
        });
        return noticeFromRow(rows[0]);
      },
      async update(id, patch) {
        const rows = await rest<Row[]>(`notices?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: noticeToRow(patch),
          prefer: "return=representation",
        });
        return rows[0] ? noticeFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`notices?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    importantNotices: {
      async list() {
        const rows = await rest<Row[]>("important_notices?select=*&order=created_at.desc");
        return rows.map(importantNoticeFromRow);
      },
      async getActive(now = new Date()) {
        const rows = await rest<Row[]>(
          "important_notices?select=*&active=eq.true&order=updated_at.desc",
        );
        const t = now.getTime();
        const match = rows
          .map(importantNoticeFromRow)
          .find(
            (n) =>
              (!n.startsAt || new Date(n.startsAt).getTime() <= t) &&
              (!n.expiresAt || new Date(n.expiresAt).getTime() > t),
          );
        return match ?? null;
      },
      async upsert(input) {
        const nowIso = new Date().toISOString();
        const active = input.active ?? true;
        if (active) {
          await rest("important_notices?active=eq.true", {
            method: "PATCH",
            body: { active: false, updated_at: nowIso },
          });
        }
        const body: Row = {
          message: input.message,
          link_url: input.linkUrl ?? null,
          link_label: input.linkLabel ?? null,
          active,
          starts_at: input.startsAt ?? null,
          expires_at: input.expiresAt ?? null,
          updated_at: nowIso,
        };
        if (input.id) {
          const updated = await rest<Row[]>(`important_notices?id=eq.${enc(input.id)}`, {
            method: "PATCH",
            body,
            prefer: "return=representation",
          });
          if (updated[0]) return importantNoticeFromRow(updated[0]);
        }
        const rows = await rest<Row[]>("important_notices", {
          method: "POST",
          body: {
            id: input.id || `imp_${Date.now()}`,
            created_at: input.createdAt ?? nowIso,
            ...body,
          },
          prefer: "return=representation",
        });
        return importantNoticeFromRow(rows[0]);
      },
      async deactivate(id) {
        const rows = await rest<Row[]>(`important_notices?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: { active: false, updated_at: new Date().toISOString() },
          prefer: "return=representation",
        });
        return rows[0] ? importantNoticeFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`important_notices?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    events: {
      async list() {
        const rows = await rest<Row[]>("events?select=*&order=date.asc");
        return rows.map(eventFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`events?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? eventFromRow(rows[0]) : null;
      },
      async create(event) {
        const rows = await rest<Row[]>("events", {
          method: "POST",
          body: eventToRow(event),
          prefer: "return=representation",
        });
        return eventFromRow(rows[0]);
      },
      async update(id, patch) {
        const rows = await rest<Row[]>(`events?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: eventToRow(patch),
          prefer: "return=representation",
        });
        return rows[0] ? eventFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`events?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    registrations: {
      async list() {
        const rows = await rest<Row[]>("registrations?select=*&order=registered_at.desc");
        return rows.map(registrationFromRow);
      },
      async listByEvent(eventId) {
        const rows = await rest<Row[]>(
          `registrations?select=*&event_id=eq.${enc(eventId)}&order=registered_at.desc`,
        );
        return rows.map(registrationFromRow);
      },
      async listByStudent(studentId) {
        const rows = await rest<Row[]>(
          `registrations?select=*&student_id=eq.${enc(studentId)}&order=registered_at.desc`,
        );
        return rows.map(registrationFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`registrations?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? registrationFromRow(rows[0]) : null;
      },
      async create(registration) {
        const rows = await rest<Row[]>("registrations", {
          method: "POST",
          body: registrationToRow(registration),
          prefer: "return=representation",
        });
        return registrationFromRow(rows[0]);
      },
      async update(id, patch) {
        const rows = await rest<Row[]>(`registrations?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: registrationToRow(patch),
          prefer: "return=representation",
        });
        return rows[0] ? registrationFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`registrations?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
      async deleteByStudent(studentId) {
        const rows = await rest<Row[]>(`registrations?student_id=eq.${enc(studentId)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length;
      },
    },

    payments: {
      async list() {
        const rows = await rest<Row[]>("payments?select=*&order=created_at.desc");
        return rows.map(paymentFromRow);
      },
      async listByRegistration(registrationId) {
        const rows = await rest<Row[]>(
          `payments?select=*&registration_id=eq.${enc(registrationId)}&order=created_at.desc`,
        );
        return rows.map(paymentFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`payments?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? paymentFromRow(rows[0]) : null;
      },
      async create(payment) {
        const rows = await rest<Row[]>("payments", {
          method: "POST",
          body: {
            id: payment.id,
            registration_id: payment.registrationId,
            amount: payment.amount,
            currency: payment.currency,
            gateway: payment.gateway,
            gateway_reference: payment.gatewayReference ?? null,
            status: payment.status,
            created_at: payment.createdAt,
          },
          prefer: "return=representation",
        });
        return paymentFromRow(rows[0]);
      },
      async update(id, patch) {
        const body: Row = {};
        if (patch.status !== undefined) body.status = patch.status;
        if ("gatewayReference" in patch) body.gateway_reference = patch.gatewayReference ?? null;
        if (patch.gateway !== undefined) body.gateway = patch.gateway;
        if (patch.amount !== undefined) body.amount = patch.amount;
        const rows = await rest<Row[]>(`payments?id=eq.${enc(id)}`, {
          method: "PATCH",
          body,
          prefer: "return=representation",
        });
        return rows[0] ? paymentFromRow(rows[0]) : null;
      },
    },

    certificates: {
      async list() {
        const rows = await rest<Row[]>("certificates?select=*&order=issued_at.desc.nullslast");
        return rows.map(certificateFromRow);
      },
      async listByEvent(eventId) {
        const rows = await rest<Row[]>(
          `certificates?select=*&event_id=eq.${enc(eventId)}&order=issued_at.desc.nullslast`,
        );
        return rows.map(certificateFromRow);
      },
      async listByStudent(studentId) {
        const rows = await rest<Row[]>(
          `certificates?select=*&student_id=eq.${enc(studentId)}&order=issued_at.desc.nullslast`,
        );
        return rows.map(certificateFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`certificates?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? certificateFromRow(rows[0]) : null;
      },
      async findByEventAndStudent(eventId, studentId) {
        const rows = await rest<Row[]>(
          `certificates?select=*&event_id=eq.${enc(eventId)}&student_id=eq.${enc(studentId)}&limit=1`,
        );
        return rows[0] ? certificateFromRow(rows[0]) : null;
      },
      async create(cert) {
        const rows = await rest<Row[]>("certificates", {
          method: "POST",
          body: {
            id: cert.id,
            event_id: cert.eventId,
            student_id: cert.studentId,
            registration_id: cert.registrationId ?? null,
            event_title: cert.eventTitle,
            student_name: cert.studentName,
            issued_at: cert.issuedAt ?? null,
            certificate_url: cert.certificateUrl ?? null,
            status: cert.status,
          },
          prefer: "return=representation",
        });
        return certificateFromRow(rows[0]);
      },
      async update(id, patch) {
        const body: Row = {};
        if (patch.status !== undefined) body.status = patch.status;
        if ("issuedAt" in patch) body.issued_at = patch.issuedAt ?? null;
        if ("certificateUrl" in patch) body.certificate_url = patch.certificateUrl ?? null;
        if (patch.eventTitle !== undefined) body.event_title = patch.eventTitle;
        if (patch.studentName !== undefined) body.student_name = patch.studentName;
        const rows = await rest<Row[]>(`certificates?id=eq.${enc(id)}`, {
          method: "PATCH",
          body,
          prefer: "return=representation",
        });
        return rows[0] ? certificateFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`certificates?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows[0] ? certificateFromRow(rows[0]) : null;
      },
      async deleteByStudent(studentId) {
        const rows = await rest<Row[]>(`certificates?student_id=eq.${enc(studentId)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length;
      },
    },

    contacts: {
      async list() {
        const rows = await rest<Row[]>("contacts?select=*&order=sort_order.asc,name.asc");
        return rows.map(contactFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`contacts?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? contactFromRow(rows[0]) : null;
      },
      async create(contact) {
        const rows = await rest<Row[]>("contacts", {
          method: "POST",
          body: contactToRow(contact),
          prefer: "return=representation",
        });
        return contactFromRow(rows[0]);
      },
      async update(id, patch) {
        const rows = await rest<Row[]>(`contacts?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: contactToRow(patch),
          prefer: "return=representation",
        });
        return rows[0] ? contactFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`contacts?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    btechResources: {
      async list() {
        const rows = await rest<Row[]>("btech_resources?select=*&order=category.asc,title.asc");
        return rows.map(btechFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`btech_resources?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? btechFromRow(rows[0]) : null;
      },
      async create(resource) {
        const rows = await rest<Row[]>("btech_resources", {
          method: "POST",
          body: btechToRow(resource),
          prefer: "return=representation",
        });
        return btechFromRow(rows[0]);
      },
      async update(id, patch) {
        const rows = await rest<Row[]>(`btech_resources?id=eq.${enc(id)}`, {
          method: "PATCH",
          body: btechToRow(patch),
          prefer: "return=representation",
        });
        return rows[0] ? btechFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`btech_resources?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    ideas: {
      async list() {
        const rows = await rest<Row[]>("ideas?select=*&order=created_at.desc");
        return rows.map(ideaFromRow);
      },
      async listByCreator(userId) {
        const rows = await rest<Row[]>(
          `ideas?select=*&created_by_user_id=eq.${enc(userId)}&order=created_at.desc`,
        );
        return rows.map(ideaFromRow);
      },
      async getById(id) {
        const rows = await rest<Row[]>(`ideas?select=*&id=eq.${enc(id)}&limit=1`);
        return rows[0] ? ideaFromRow(rows[0]) : null;
      },
      async create(idea) {
        const rows = await rest<Row[]>("ideas", {
          method: "POST",
          body: {
            id: idea.id,
            title: idea.title,
            description: idea.description,
            status: idea.status,
            created_by_user_id: idea.createdBy,
            created_by_name: idea.createdByName ?? null,
            created_at: idea.createdAt,
            updated_at: idea.updatedAt ?? idea.createdAt,
            review_note: idea.reviewNote ?? null,
          },
          prefer: "return=representation",
        });
        return ideaFromRow(rows[0]);
      },
      async update(id, patch) {
        const body: Row = {};
        if (patch.title !== undefined) body.title = patch.title;
        if (patch.description !== undefined) body.description = patch.description;
        if (patch.status !== undefined) body.status = patch.status;
        if ("reviewNote" in patch) body.review_note = patch.reviewNote ?? null;
        if (patch.updatedAt !== undefined) body.updated_at = patch.updatedAt;
        const rows = await rest<Row[]>(`ideas?id=eq.${enc(id)}`, {
          method: "PATCH",
          body,
          prefer: "return=representation",
        });
        return rows[0] ? ideaFromRow(rows[0]) : null;
      },
      async delete(id) {
        const rows = await rest<Row[]>(`ideas?id=eq.${enc(id)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
      async deleteByCreator(userId) {
        const rows = await rest<Row[]>(`ideas?created_by_user_id=eq.${enc(userId)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length;
      },
    },

    quoteOverride: {
      async get() {
        const rows = await rest<Row[]>("quote_overrides?select=*&id=eq.active_quote&limit=1");
        return rows[0] ? quoteFromRow(rows[0]) : null;
      },
      async set(input) {
        const rows = await rest<Row[]>("quote_overrides?on_conflict=id", {
          method: "POST",
          body: {
            id: "active_quote",
            text: input.text,
            attribution: input.attribution,
            starts_at: input.startsAt ?? null,
            ends_at: input.endsAt ?? null,
            updated_at: input.updatedAt ?? new Date().toISOString(),
          },
          prefer: "resolution=merge-duplicates,return=representation",
        });
        return quoteFromRow(rows[0]);
      },
      async clear() {
        const rows = await rest<Row[]>("quote_overrides?id=eq.active_quote", {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    notificationSettings: {
      async get(userId) {
        const rows = await rest<Row[]>(
          `notification_settings?select=*&user_id=eq.${enc(userId)}&limit=1`,
        );
        return rows[0] ? (rows[0].settings as NotificationSettings) : null;
      },
      async set(userId, settings) {
        const next: NotificationSettings = { ...settings, updatedAt: new Date().toISOString() };
        const rows = await rest<Row[]>("notification_settings?on_conflict=user_id", {
          method: "POST",
          body: { user_id: userId, settings: next, updated_at: next.updatedAt },
          prefer: "resolution=merge-duplicates,return=representation",
        });
        return rows[0].settings as NotificationSettings;
      },
      async delete(userId) {
        const rows = await rest<Row[]>(`notification_settings?user_id=eq.${enc(userId)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length > 0;
      },
    },

    reminderSends: {
      async hasSent(eventId, userId, reminderKey) {
        const rows = await rest<Row[]>(
          `reminder_sends?select=id&event_id=eq.${enc(eventId)}&user_id=eq.${enc(userId)}&reminder_key=eq.${enc(reminderKey)}&limit=1`,
        );
        return rows.length > 0;
      },
      async recordSent(input) {
        const sentAt = input.sentAt ?? new Date().toISOString();
        const rows = await rest<Row[]>(
          "reminder_sends?on_conflict=event_id,user_id,reminder_key",
          {
            method: "POST",
            body: {
              event_id: input.eventId,
              user_id: input.userId,
              reminder_key: input.reminderKey,
              sent_at: sentAt,
            },
            prefer: "resolution=ignore-duplicates,return=representation",
          },
        );
        if (rows.length > 0) {
          return { created: true, record: reminderFromRow(rows[0]) };
        }
        const existing = await rest<Row[]>(
          `reminder_sends?select=*&event_id=eq.${enc(input.eventId)}&user_id=eq.${enc(input.userId)}&reminder_key=eq.${enc(input.reminderKey)}&limit=1`,
        );
        return {
          created: false,
          record: existing[0]
            ? reminderFromRow(existing[0])
            : { eventId: input.eventId, userId: input.userId, reminderKey: input.reminderKey, sentAt },
        };
      },
      async list(limit = 200) {
        const lim = Math.max(1, Math.min(1000, Math.floor(limit)));
        const rows = await rest<Row[]>(
          `reminder_sends?select=*&order=sent_at.desc&limit=${lim}`,
        );
        return rows.map(reminderFromRow);
      },
    },

    auditLog: {
      async append(entry) {
        const rows = await rest<Row[]>("audit_log", {
          method: "POST",
          body: {
            id: entry.id,
            type: entry.type,
            action: entry.action,
            summary: entry.summary,
            actor_id: entry.actorId ?? null,
            actor_name: entry.actorName ?? null,
            target_id: entry.targetId ?? null,
            target_type: entry.targetType ?? null,
            meta: entry.meta ?? {},
            created_at: entry.createdAt,
          },
          prefer: "return=representation",
        });
        return auditFromRow(rows[0]);
      },
      async list(opts) {
        const limit =
          typeof opts?.limit === "number" && Number.isFinite(opts.limit) && opts.limit > 0
            ? Math.min(500, Math.floor(opts.limit))
            : 200;
        const filter = opts?.type?.trim() ? `&type=eq.${enc(opts.type.trim())}` : "";
        const rows = await rest<Row[]>(
          `audit_log?select=*${filter}&order=created_at.desc&limit=${limit}`,
        );
        return rows.map(auditFromRow);
      },
      async listTypes() {
        const rows = await rest<Row[]>("audit_log?select=type");
        return Array.from(new Set(rows.map((r) => String(r.type)))).sort();
      },
    },

    games: {
      async listConfigs() {
        const rows = await rest<Row[]>("game_config?select=*&order=game_id.asc");
        return rows.map(gameConfigFromRow);
      },
      async getConfig(gameId) {
        const rows = await rest<Row[]>(`game_config?select=*&game_id=eq.${enc(gameId)}&limit=1`);
        return rows[0] ? gameConfigFromRow(rows[0]) : null;
      },
      async setConfig(gameId, enabled, updatedAt) {
        const rows = await rest<Row[]>("game_config?on_conflict=game_id", {
          method: "POST",
          body: {
            game_id: gameId,
            enabled,
            updated_at: updatedAt ?? new Date().toISOString(),
          },
          prefer: "resolution=merge-duplicates,return=representation",
        });
        return gameConfigFromRow(rows[0]);
      },
      async listScores(gameId, limit) {
        const g = gameId ? `&game_id=eq.${enc(gameId)}` : "";
        const l = typeof limit === "number" && limit > 0 ? `&limit=${Math.floor(limit)}` : "";
        const rows = await rest<Row[]>(`game_scores?select=*${g}&order=created_at.desc${l}`);
        return rows.map(gameScoreFromRow);
      },
      async addScore(score) {
        const rows = await rest<Row[]>("game_scores", {
          method: "POST",
          body: {
            id: score.id,
            user_id: score.userId,
            game_id: score.gameId,
            mode: score.mode,
            size: score.size,
            score: score.score,
            time_ms: score.timeMs,
            won: score.won,
            moves: score.moves,
            attempts: score.attempts,
            level: score.level,
            daily_date_key: score.dailyDateKey,
            meta: score.meta ?? {},
            created_at: score.createdAt,
          },
          prefer: "return=representation",
        });
        return gameScoreFromRow(rows[0]);
      },
      async deleteScore(gameId, scoreId) {
        const rows = await rest<Row[]>(
          `game_scores?game_id=eq.${enc(gameId)}&id=eq.${enc(scoreId)}`,
          { method: "DELETE", prefer: "return=representation" },
        );
        return rows.length > 0;
      },
      async deleteScoresByGame(gameId) {
        const rows = await rest<Row[]>(`game_scores?game_id=eq.${enc(gameId)}`, {
          method: "DELETE",
          prefer: "return=representation",
        });
        return rows.length;
      },
      async listStats(userId) {
        const filter = userId ? `&user_id=eq.${enc(userId)}` : "";
        const rows = await rest<Row[]>(`game_stats?select=*${filter}`);
        return rows.map(gameStatsFromRow);
      },
      async getStats(userId, gameId) {
        const rows = await rest<Row[]>(
          `game_stats?select=*&user_id=eq.${enc(userId)}&game_id=eq.${enc(gameId)}&limit=1`,
        );
        return rows[0] ? gameStatsFromRow(rows[0]) : null;
      },
      async upsertStats(stats) {
        const rows = await rest<Row[]>("game_stats?on_conflict=user_id,game_id", {
          method: "POST",
          body: {
            user_id: stats.userId,
            game_id: stats.gameId,
            played: stats.played,
            wins: stats.wins,
            best_score: stats.bestScore,
            best_time_ms: stats.bestTimeMs,
            current_streak: stats.currentStreak,
            best_streak: stats.bestStreak,
            last_played_date: stats.lastPlayedDate,
            last_win_date: stats.lastWinDate,
            updated_at: stats.updatedAt,
          },
          prefer: "resolution=merge-duplicates,return=representation",
        });
        return gameStatsFromRow(rows[0]);
      },
    },
  };
}
