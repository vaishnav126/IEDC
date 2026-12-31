import { serverEnv, dbHealthcheck, getMissingRequiredEnvForDbMode, ok, fail } from "../../../../lib/server";
import { ADMIN_POSTS, requireRole } from "../../../../lib/auth";

/**
 * GET /api/admin/db-health (admin only)
 * Backend foundation helper endpoint.
 * - In mock mode: reports mock mode and env status.
 * - In DB mode: performs a simple SELECT now() healthcheck.
 */
export async function GET(request: Request) {
  const auth = await requireRole(request, ADMIN_POSTS);
  if (!auth.ok) return auth.response;
  const missing = getMissingRequiredEnvForDbMode();

  if (serverEnv.useMockDb) {
    return ok({
      mode: "mock" as const,
      dbConfigured: Boolean(serverEnv.databaseUrl),
      ok: true,
      missing,
      note: "USE_MOCK_DB=true, so APIs may still use in-memory stores until migrated.",
    });
  }

  if (missing.length > 0) {
    return fail("Database mode is enabled but required env vars are missing.", 500, {
      code: "DB_ENV_MISSING",
      details: { missing },
    });
  }

  const health = await dbHealthcheck();
  if (!health.ok) {
    return fail("Database healthcheck failed.", 500, {
      code: "DB_HEALTHCHECK_FAILED",
      details: { error: health.error },
    });
  }

  return ok({
    mode: "database" as const,
    dbConfigured: true,
    ok: true,
    now: health.now,
    missing,
  });
}
