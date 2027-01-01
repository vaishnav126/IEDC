-- 001_role_based_content.sql (made idempotent/safe for fresh DB bootstrap)
-- Phase 2: role-based content management.
-- Safe to run before or after 002_backend_foundation_schema.sql.

BEGIN;

ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS post TEXT,
  ADD COLUMN IF NOT EXISTS photo_url TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'post'
  ) THEN
    UPDATE users SET post = 'student' WHERE post IS NULL;
    ALTER TABLE users ALTER COLUMN post SET DEFAULT 'student';
    -- Constraints may already exist from 002; ignore duplicates.
    BEGIN
      ALTER TABLE users ADD CONSTRAINT users_post_check CHECK (post IN ('student', 'student_lead', 'faculty_coordinator'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER TABLE users ALTER COLUMN post SET NOT NULL;
    EXCEPTION WHEN others THEN NULL;
    END;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users') THEN
    UPDATE users SET post = 'faculty_coordinator' WHERE role = 'admin' AND (post IS NULL OR post = 'student');
  END IF;
END $$;

ALTER TABLE IF EXISTS notices
  ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'notices' AND column_name = 'date'
  ) THEN
    UPDATE notices SET created_at = date WHERE created_at IS NULL AND date IS NOT NULL;
  END IF;
END $$;

ALTER TABLE IF EXISTS events
  ADD COLUMN IF NOT EXISTS date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'start_at'
  ) THEN
    UPDATE events SET date = start_at WHERE date IS NULL AND start_at IS NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users') THEN
    CREATE TABLE IF NOT EXISTS ideas (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'reviewing', 'accepted', 'declined')),
      created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_by_name TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      review_note TEXT
    );
  END IF;
END $$;

-- Compatibility if an older ideas table used created_by.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='ideas' AND column_name='created_by'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='ideas' AND column_name='created_by_user_id'
  ) THEN
    ALTER TABLE ideas RENAME COLUMN created_by TO created_by_user_id;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'registrations') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_active_registration_unique
      ON registrations (student_id, event_id)
      WHERE status = 'registered';
  END IF;
END $$;

COMMIT;
