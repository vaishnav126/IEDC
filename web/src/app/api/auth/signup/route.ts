import { isReservedAdminIdentity } from "../../../../lib/admin-identity";
import { mockUsers } from "../../../../lib/mock-data";
import { rateLimit, rateLimitHeaders } from "../../../../lib/rate-limit";
import { fail, ok } from "../../../../lib/server/api-response";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "../../../../lib/server/session";
import { isValidEmail, isValidIndianMobile } from "../../../../lib/utils";
import { optionalString, requireString } from "../../../../lib/validate";
import type { User } from "../../../../lib/types";

const SIGNUP_LIMIT = 10;
const SIGNUP_WINDOW_MS = 10 * 60 * 1000;

/** POST /api/auth/signup — student signup; reserved admin identity is forbidden. */
export async function POST(request: Request) {
  const xf = request.headers.get("x-forwarded-for");
  const ip = (xf ? xf.split(",")[0]?.trim() : "") || request.headers.get("x-real-ip") || "unknown";
  const rl = rateLimit(`signup:${ip}`, SIGNUP_LIMIT, SIGNUP_WINDOW_MS);
  const rlHeaders = rateLimitHeaders({ ...rl, limit: SIGNUP_LIMIT });
  if (!rl.ok) {
    return fail("Too many signup attempts. Please try again later.", 429, {
      code: "RATE_LIMITED",
      headers: rlHeaders,
    });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return fail("Invalid JSON body.", 400, { code: "BAD_REQUEST", headers: rlHeaders });
  }

  // Signup can never claim admin identity or set a post/role.
  if ("post" in body || "role" in body || isReservedAdminIdentity(body)) {
    return fail("That email, name or post is reserved and cannot be used for signup.", 403, {
      code: "RESERVED_ADMIN_IDENTITY",
      headers: rlHeaders,
    });
  }

  const name = requireString(body, "name", { min: 2, max: 100 });
  if ("error" in name) {
    return fail(name.error!, 400, { code: "BAD_REQUEST", headers: rlHeaders });
  }
  const emailRaw = requireString(body, "email", { max: 254 });
  if ("error" in emailRaw) {
    return fail(emailRaw.error!, 400, { code: "BAD_REQUEST", headers: rlHeaders });
  }
  if (!isValidEmail(emailRaw.value!)) {
    return fail("Enter a valid email address.", 400, { code: "BAD_REQUEST", headers: rlHeaders });
  }
  const password = body.password;
  if (typeof password !== "string" || password.length < 6) {
    return fail("Password must be at least 6 characters.", 400, {
      code: "BAD_REQUEST",
      headers: rlHeaders,
    });
  }
  const phone = optionalString(body, "phone", { max: 20 });
  if ("error" in phone) {
    return fail(phone.error!, 400, { code: "BAD_REQUEST", headers: rlHeaders });
  }
  if (phone.value && !isValidIndianMobile(phone.value)) {
    return fail("Enter a valid Indian mobile number (10 digits, optional +91).", 400, {
      code: "BAD_REQUEST",
      headers: rlHeaders,
    });
  }

  const email = emailRaw.value!.toLowerCase();
  if (mockUsers.some((u) => u.email.trim().toLowerCase() === email)) {
    return fail("An account with this email already exists.", 409, {
      code: "EMAIL_TAKEN",
      headers: rlHeaders,
    });
  }

  // TODO(DB): persist hashed password + user record instead of in-memory mockUsers.
  const user: User = {
    id: `stu_${Date.now().toString(36)}`,
    name: name.value!,
    email,
    phone: phone.value,
    role: "student",
    post: "student",
    createdAt: new Date().toISOString(),
  };
  mockUsers.push(user);

  const token = createSessionToken({
    uid: user.id,
    post: user.post,
    email: user.email,
    name: user.name,
  });
  const res = ok({ user }, { headers: rlHeaders });
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
