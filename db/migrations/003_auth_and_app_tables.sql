-- 003_auth_and_app_tables.sql
-- Completes the Supabase/Postgres schema for:
--   - admin post on users
--   - student email verification + password reset tokens (hashed only)
--   - case-insensitive unique email index
--   - Row Level Security (RLS) enabled on all app tables
--
-- Idempotent and safe to run after 001_role_based_content.sql and
-- 002_backend_foundation_schema.sql (either in Supabase SQL Editor or via
-- `npm run db:migrate` in web/).

BEGIN;

-- 1. Allow 'admin' in users.post and add email_verified_at.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'users'
  ) THEN
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

    -- Replace older CHECK constraint on post if present.
    IF EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'users_post_check'
        AND conrelid = 'users'::regclass
    ) THEN
      ALTER TABLE users DROP CONSTRAINT users_post_check;
    END IF;

    ALTER TABLE users
      ADD CONSTRAINT users_post_check
      CHECK (post IN ('student', 'student_lead', 'faculty_coordinator', 'admin'));
  END IF;
END $$;

-- Enforce case-insensitive email uniqueness.
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
  ON users (LOWER(email));

-- 2. Hashed auth tokens for email verification and password reset.
-- Plaintext tokens are NEVER stored in Postgres.
CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose
  ON auth_tokens (user_id, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_expires_at
  ON auth_tokens (expires_at);

-- 3. Helpful index for audit log type lookups and reminder deduplication.
CREATE INDEX IF NOT EXISTS idx_reminder_sends_event_key
  ON reminder_sends (event_id, reminder_key);

-- 4. Enable Row Level Security (RLS) on all application tables.
-- No public anon policies are created: all access flows through the Next.js
-- server using SUPABASE_SECRET_KEY (which bypasses RLS safely on the server).
ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS auth_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS important_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS btech_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS quote_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS reminder_sends ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS game_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS game_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS game_stats ENABLE ROW LEVEL SECURITY;

COMMIT;
