export type Post = "student" | "student_lead" | "faculty_coordinator" | "admin";
export type Role = "student" | "admin"; // legacy; use `post` for content permissions

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  rollNo?: string;
  department?: string;
  year?: string;
  semester?: string;
  college?: string;
  avatarUrl?: string;
  photoUrl?: string;
  role: Role;
  /** Content/authority role. Default: student. Only changeable by faculty_coordinator. */
  post: Post;
  /** Leaderboard visibility. Default true. When false, shown as Anonymous. */
  showOnLeaderboard?: boolean;
  createdAt: string; // ISO
}

export type NoticeCategory = "general" | "event" | "important" | "result";

export interface Notice {
  id: string;
  title: string;
  body: string;
  category?: NoticeCategory;
  date?: string; // ISO (legacy display date)
  postedBy?: string;
  /** Pinned notices sort first. */
  pinned: boolean;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string; // ISO
  updatedAt?: string; // ISO
}

export type EventType =
  | "workshop"
  | "hackathon"
  | "talk"
  | "meetup"
  | "competition"
  | "other";

export type EventMode = "online" | "offline" | "hybrid";

export interface Event {
  id: string;
  title: string;
  description: string;
  type?: EventType;
  /** Primary event date/time (ISO). */
  date: string; // ISO
  startAt?: string; // ISO (legacy alias)
  endAt?: string; // ISO
  venue: string;
  mode?: EventMode;
  posterUrl?: string;
  registrationDeadline?: string; // ISO
  capacity?: number;
  registeredCount?: number;
  registrationOpen: boolean;
  organizer?: string;
  eligibility?: string;
  certificateAvailable?: boolean;
  contactName?: string;
  contactPhone?: string;
  /** Fee in INR. 0 or undefined = free. */
  fee?: number;
  createdAt?: string; // ISO
  updatedAt?: string; // ISO
}

export type RegistrationStatus = "registered" | "cancelled" | "pending_payment" | "confirmed";
export type AttendanceStatus = "pending" | "present" | "absent";

export interface Registration {
  id: string;
  eventId: string;
  studentId: string;
  name: string;
  email: string;
  phone: string;
  rollNo: string;
  department: string;
  year: string;
  college?: string;
  semester?: string;
  answers?: Record<string, string>;
  /** "registered" kept for legacy; free events become "confirmed", paid become "pending_payment" until paid. */
  status: RegistrationStatus;
  attendance: AttendanceStatus;
  registeredAt: string; // ISO
}

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type PaymentGateway = "none" | "razorpay" | "manual";

export interface Payment {
  id: string;
  registrationId: string;
  amount: number; // INR
  currency: "INR";
  gateway: PaymentGateway;
  gatewayReference?: string;
  status: PaymentStatus;
  createdAt: string; // ISO
  updatedAt?: string; // ISO
}

export type CertificateStatus = "available" | "processing" | "not_eligible";

export interface Certificate {
  id: string;
  eventId: string;
  studentId: string;
  eventTitle: string;
  studentName: string;
  issuedAt?: string; // ISO
  certificateUrl?: string;
  status: CertificateStatus;
  /** Optional link back to the registration that earned it (mock). */
  registrationId?: string;
}

export type ContactGroup = "faculty" | "student_lead" | "team" | "general";

export interface Contact {
  id: string;
  name: string;
  role: string;
  group: ContactGroup;
  department?: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  socials?: { label: string; url: string }[];
  order?: number;
}

export type BTechCategory =
  | "academic_calendar"
  | "syllabus"
  | "exam"
  | "study_material"
  | "link"
  | "other";

export interface BTechResource {
  id: string;
  category: BTechCategory;
  title: string;
  description?: string;
  department?: string;
  semester?: string;
  url?: string;
  fileUrl?: string;
  updatedAt: string; // ISO
}

export type IdeaStatus = "new" | "reviewing" | "accepted" | "declined";

export interface Idea {
  id: string;
  title: string;
  description: string;
  status: IdeaStatus;
  createdBy: string; // user id
  createdByName?: string;
  createdAt: string; // ISO
  updatedAt?: string; // ISO
  reviewNote?: string;
}

/** Important notice banner shown on Home (single active). */
export interface ImportantNotice {
  id: string;
  message: string;
  linkUrl?: string;
  linkLabel?: string;
  active: boolean;
  startsAt?: string; // ISO
  expiresAt?: string; // ISO
  createdAt: string; // ISO
  updatedAt?: string; // ISO
}

export interface QuoteOverride {
  text: string;
  attribution: string;
  startsAt?: string; // ISO
  endsAt?: string; // ISO
  updatedAt: string; // ISO
}

export type AuditType =
  | "notice"
  | "event"
  | "registration"
  | "attendance"
  | "certificate"
  | "contact"
  | "btech"
  | "user"
  | "idea"
  | "game"
  | "important_notice"
  | "quote"
  | "account";

/** Audit log entry for admin activity. Mock in-memory store; TODO(DB): audit_log table. */
export interface AuditEntry {
  id: string;
  type: AuditType;
  action: string;
  summary: string;
  actorId?: string;
  actorName?: string;
  actorPost?: Post;
  actorEmail?: string;
  targetId?: string;
  targetType?: string;
  meta?: Record<string, unknown>;
  createdAt: string; // ISO
}

export type ReminderTiming = "1d" | "1h" | "both";
export type NoticeBoardMode = "all" | "pinned_only";

export interface NotificationChannelPrefs {
  push: boolean;
  inApp: boolean;
  sound: boolean;
  vibrate: boolean;
}

export interface NotificationSettings {
  masterEnabled: boolean;
  newEvents: NotificationChannelPrefs;
  eventReminders: NotificationChannelPrefs & { timing: ReminderTiming };
  eventChanges: NotificationChannelPrefs;
  noticeBoard: NotificationChannelPrefs & { mode: NoticeBoardMode };
  certificateReady: NotificationChannelPrefs;
  ideaStatusUpdates: NotificationChannelPrefs;
  quietHours: {
    enabled: boolean;
    from: string; // "HH:MM" 24h local
    to: string;   // "HH:MM"
  };
  updatedAt?: string; // ISO
}

