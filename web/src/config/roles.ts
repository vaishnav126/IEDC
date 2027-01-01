import { ADMIN_POST } from "../lib/admin-identity";
import type { Post } from "../lib/types";

export { ADMIN_POST };

export type AdminSection =
  | "events"
  | "notices"
  | "ideas"
  | "important_notice"
  | "games"
  | "registrations"
  | "attendance"
  | "certificates"
  | "contacts"
  | "btech"
  | "quote"
  | "activity_log"
  | "users"
  | "db_health";

export const ADMIN_PANEL_POSTS: readonly Post[] = [
  "admin",
  "faculty_coordinator",
  "student_lead",
];

/**
 * Single source of truth for admin permissions.
 * Default: student_lead and faculty_coordinator get every section EXCEPT
 * users (post management) and db-health, which are admin only.
 */
export const ADMIN_SECTION_PERMISSIONS: Record<AdminSection, readonly Post[]> = {
  events: ["admin", "faculty_coordinator", "student_lead"],
  notices: ["admin", "faculty_coordinator", "student_lead"],
  ideas: ["admin", "faculty_coordinator", "student_lead"],
  important_notice: ["admin", "faculty_coordinator", "student_lead"],
  games: ["admin", "faculty_coordinator", "student_lead"],
  registrations: ["admin", "faculty_coordinator", "student_lead"],
  attendance: ["admin", "faculty_coordinator", "student_lead"],
  certificates: ["admin", "faculty_coordinator", "student_lead"],
  contacts: ["admin", "faculty_coordinator", "student_lead"],
  btech: ["admin", "faculty_coordinator", "student_lead"],
  quote: ["admin", "faculty_coordinator", "student_lead"],
  activity_log: ["admin", "faculty_coordinator", "student_lead"],
  users: ["admin"],
  db_health: ["admin"],
};

export function rolesForSection(section: AdminSection): readonly Post[] {
  return ADMIN_SECTION_PERMISSIONS[section];
}

export function canAccessSection(post: Post | null | undefined, section: AdminSection): boolean {
  if (!post) return false;
  return (ADMIN_SECTION_PERMISSIONS[section] as readonly string[]).includes(post);
}

export function canAccessAdminPanel(post: Post | null | undefined): boolean {
  if (!post) return false;
  return (ADMIN_PANEL_POSTS as readonly string[]).includes(post);
}

export function canManageUserPosts(post: Post | null | undefined): boolean {
  return canAccessSection(post, "users");
}

/** Posts assignable by admin through post-management UI/API (never "admin"). */
export const ASSIGNABLE_POSTS: readonly Post[] = [
  "student",
  "student_lead",
  "faculty_coordinator",
];

/** Legacy export names kept as compatibility aliases. */
export const ADMIN_POSTS: readonly Post[] = ADMIN_PANEL_POSTS;
export const FACULTY_ONLY: readonly Post[] = rolesForSection("users");