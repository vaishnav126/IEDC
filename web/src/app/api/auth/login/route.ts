import {
  ADMIN_EMAIL,
  ADMIN_NAME,
  ADMIN_USER_ID,
  getAdminPassword,
  getMissingAdminAuthEnv,
  isReservedAdminEmail,
  normalizeEmail,
  safeEqual,
} from "../../../../lib/server/admin-auth";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "../../../../lib/server/session";
import { ok, fail } from "../../../../lib/server/api-response";
import { rateLimit, rateLimitHeaders } from "../../../../lib/rate-limit";

const LOGIN_LIMIT = 10;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

type LoginBody = { email?: unknown; password?: unknown };

function getClientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

/** POST /api/auth/login — admin sign-in with a signed HTTP-only session cookie. */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = rateLimit(`login:${ip}`, LOGIN_LIMIT, LOGIN_WINDOW_MS);
  const rlHeaders = rateLimitHeaders({ ...rl, limit: LOGIN_LIMIT });
  if (!rl.ok) {
    return fail("Too many login attempts. Please try again later.", 429, {
      code: "RATE_LIMITED",
      headers: rlHeaders,
    });
  }

  let body: LoginBody | null = null;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    body = null;
  }
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !password) {
    return fail("Email and password are required.", 400, { code: "BAD_REQUEST", headers: rlHeaders });
  }

  // Only the reserved admin account can log in; never reveal whether the email exists.
  if (!isReservedAdminEmail(email)) {
    return fail("Invalid email or password.", 401, { code: "INVALID_CREDENTIALS", headers: rlHeaders });
  }

  const missing = getMissingAdminAuthEnv();
  if (missing.length > 0) {
    return fail("Admin login is not configured.", 503, {
      code: "ADMIN_AUTH_NOT_CONFIGURED",
      details: { missing },
      headers: rlHeaders,
    });
  }

  const configured = getAdminPassword();
  // Constant-time check; ADMIN_PASSWORD never leaves the server.
  if (!configured || !safeEqual(password, configured)) {
    return fail("Invalid email or password.", 401, { code: "INVALID_CREDENTIALS", headers: rlHeaders });
  }

  const token = createSessionToken({
    uid: ADMIN_USER_ID,
    post: "admin",
    email: ADMIN_EMAIL,
    name: ADMIN_NAME,
  });

  const res = ok(
    {
      user: {
        id: ADMIN_USER_ID,
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        post: "admin" as const,
        role: "admin" as const,
      },
    },
    { headers: rlHeaders },
  );
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
