import type { AuditEntry, AuditType, Post } from "./types";

/**
 * In-memory admin audit log (MOCK). TODO(DB): persist to audit_log table.
 * Newest entries are returned first by listAuditEntries().
 */
let entries: AuditEntry[] = [];
let seq = 0;

export type AuditActor = {
  id?: string;
  name?: string;
  post?: Post;
  email?: string;
} | null;

export type AuditInput = {
  actor?: AuditActor;
  type: AuditType;
  action: string;
  summary: string;
  targetId?: string;
  targetType?: string;
  meta?: Record<string, unknown>;
  /** Optional override for deterministic tests. */
  at?: string;
};

export function recordAudit(input: AuditInput): AuditEntry {
  seq += 1;
  const createdAt = input.at ?? new Date().toISOString();
  const entry: AuditEntry = {
    id: `audit_${Date.now()}_${seq}`,
    type: input.type,
    action: input.action,
    summary: input.summary,
    actorId: input.actor?.id,
    actorName: input.actor?.name,
    actorPost: input.actor?.post,
    actorEmail: input.actor?.email,
    targetId: input.targetId,
    targetType: input.targetType,
    meta: input.meta,
    createdAt,
  };
  entries.unshift(entry);
  if (entries.length > 1000) entries = entries.slice(0, 1000);
  return entry;
}

export function listAuditEntries(opts?: { type?: string; limit?: number }): AuditEntry[] {
  const type = (opts?.type || "").trim();
  const rawLimit = opts?.limit;
  const limit =
    typeof rawLimit === "number" && Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(500, Math.floor(rawLimit))
      : 200;
  const filtered = type ? entries.filter((e) => e.type === type) : entries;
  return [...filtered]
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, limit);
}

export function listAuditTypes(): AuditType[] {
  return Array.from(new Set(entries.map((e) => e.type))).sort() as AuditType[];
}

/** Test helper; not exposed via API. */
export function clearAuditForTests(): void {
  entries = [];
  seq = 0;
}

export function auditTypeOfFilter(value: string): boolean {
  const allowed: AuditType[] = [
    "notice",
    "event",
    "registration",
    "attendance",
    "certificate",
    "contact",
    "btech",
    "user",
    "idea",
    "game",
    "important_notice",
    "quote",
    "account",
  ];
  return (allowed as string[]).includes(value);
}