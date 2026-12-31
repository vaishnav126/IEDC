/**
 * Postgres client for server-side route handlers.
 *
 * Uses DATABASE_URL (works with local Postgres and Supabase Postgres).
 * In mock mode (USE_MOCK_DB=true), the app can continue using in-memory stores;
 * real routes can switch to DB gradually.
 *
 * NOTE: Requires `pg` package (`npm install pg`). `@types/pg` is optional for IDE types.
 */

import { serverEnv } from "./env";

type QueryResultRow = Record<string, unknown>;
type QueryResult<T extends QueryResultRow = QueryResultRow> = { rows: T[]; rowCount?: number | null };
type PoolLike = {
  query: <T extends QueryResultRow = QueryResultRow>(text: string, values?: readonly unknown[]) => Promise<QueryResult<T>>;
  end: () => Promise<void>;
};
type PgModuleLike = { Pool: new (config: Record<string, unknown>) => PoolLike };

declare global {
  // eslint-disable-next-line no-var
  var __iedcPgPool: PoolLike | undefined;
}

async function loadPg(): Promise<PgModuleLike> {
  // Runtime-only load: a dynamic specifier keeps bundlers/typecheck from requiring
  // `pg` at build time, so mock-mode builds work even before `npm install pg`.
  const moduleName: string = "pg";
  return (await import(/* webpackIgnore: true */ moduleName)) as unknown as PgModuleLike;
}

function buildPoolConfig(): Record<string, unknown> {
  if (!serverEnv.databaseUrl) {
    throw new Error("DATABASE_URL is not set. Set it in web/.env.local (see .env.example).");
  }

  const config: Record<string, unknown> = {
    connectionString: serverEnv.databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  };

  if (serverEnv.databaseSsl) {
    config.ssl = { rejectUnauthorized: false };
  }

  return config;
}

export async function getDbPool(): Promise<PoolLike> {
  if (!globalThis.__iedcPgPool) {
    const pg = await loadPg();
    globalThis.__iedcPgPool = new pg.Pool(buildPoolConfig());
  }
  return globalThis.__iedcPgPool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
) {
  const pool = await getDbPool();
  return pool.query<T>(text, values);
}

export async function dbHealthcheck(): Promise<{ ok: boolean; now?: string; error?: string }> {
  try {
    const res = await dbQuery<{ now: string }>("select now()::text as now");
    return { ok: true, now: res.rows[0]?.now };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unknown DB error" };
  }
}

export async function closeDbPool(): Promise<void> {
  if (globalThis.__iedcPgPool) {
    await globalThis.__iedcPgPool.end();
    globalThis.__iedcPgPool = undefined;
  }
}

