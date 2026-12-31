/**
 * DB migration notes (foundation step)
 * - SQL files live in /db/migrations
 * - Run: npm run db:migrate (from web/)
 * - Runner tracks applied files in schema_migrations
 *
 * This file exists so backend code has a single place to document migration
 * conventions as routes are migrated from mock stores to Postgres.
 */
export const DB_MIGRATIONS_DIR = "db/migrations";
export const DB_MIGRATIONS_TABLE = "schema_migrations";
