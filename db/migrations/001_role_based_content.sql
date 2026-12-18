-- Phase 2: role-based content management (portable SQL sketch).
-- Apply with your migration tool; adjust types for your DB.

ALTER TABLE users
  ADD COLUMN post TEXT NOT NULL DEFAULT 'student'
    CHECK (post IN ('student', 'student_lead', 'faculty_coordinator')),
  ADD COLUMN photo_url TEXT;

UPDATE users SET post = 'faculty_coordinator' WHERE role = 'admin';

ALTER TABLE notices
  ADD COLUMN pinned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN updated_at TIMESTAMPTZ;

UPDATE notices SET created_at = date WHERE created_at IS NULL AND date IS NOT NULL;

ALTER TABLE events
  ADD COLUMN date TIMESTAMPTZ,
  ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN updated_at TIMESTAMPTZ;

UPDATE events SET date = start_at WHERE date IS NULL AND start_at IS NOT NULL;
-- After backfill, make date NOT NULL in a second migration once all rows are populated.

CREATE TABLE ideas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'reviewing', 'accepted', 'declined')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ,
  review_note TEXT
);

CREATE UNIQUE INDEX idx_active_registration_unique
  ON registrations (student_id, event_id)
  WHERE status = 'registered';
