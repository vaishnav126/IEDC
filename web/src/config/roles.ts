import { ADMIN_POST } from "../lib/admin-identity";
import type { Post } from "../lib/types";

export { ADMIN_POST };

/** Posts that can access /admin and admin APIs (admin only). */
export const ADMIN_POSTS: readonly Post[] = [ADMIN_POST];

/** Only admin can change user posts / perform highest-privilege actions. */
export const FACULTY_ONLY: readonly Post[] = [ADMIN_POST];
