-- 002_backend_foundation_schema.sql
-- Backend foundation schema for IEDC Connect (Postgres/Supabase Postgres).
-- Covers entities currently used by frontend/API mocks:
-- users, sessions, notices, important notices, events, registrations, payments,
-- certificates, contacts, btech resources, ideas, quote override, audit log,
-- notification settings, reminder sends, and game tables.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------
-- Utility: updated_at trigger
-- -----------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------
-- Users / auth
-- -----------------------------
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  roll_no TEXT,
  department TEXT,
  year TEXT,
  semester TEXT,
  college TEXT,
  avatar_url TEXT,
  photo_url TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  post TEXT NOT NULL DEFAULT 'student' CHECK (post IN ('student', 'student_lead', 'faculty_coordinator')),
  password_hash TEXT, -- nullable until real auth migration; store hashed password only
  show_on_leaderboard BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_post ON users(post);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Server-side sessions (for real auth step; safe to create now)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ,
  ip TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- -----------------------------
-- Notices / important notice
-- -----------------------------
CREATE TABLE IF NOT EXISTS notices (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general','event','important','result')),
  date TIMESTAMPTZ,
  posted_by TEXT,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  attachment_url TEXT,
  attachment_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notices_created_at ON notices(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_pinned_created_at ON notices(pinned DESC, created_at DESC);

DROP TRIGGER IF EXISTS trg_notices_updated_at ON notices;
CREATE TRIGGER trg_notices_updated_at
BEFORE UPDATE ON notices
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS important_notices (
  id TEXT PRIMARY KEY,
  message TEXT NOT NULL,
  link_url TEXT,
  link_label TEXT,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_important_notices_active ON important_notices(active, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_important_notices_window ON important_notices(starts_at, expires_at);

DROP TRIGGER IF EXISTS trg_important_notices_updated_at ON important_notices;
CREATE TRIGGER trg_important_notices_updated_at
BEFORE UPDATE ON important_notices
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Optional: enforce a single active row (application also enforces this)
CREATE UNIQUE INDEX IF NOT EXISTS uq_important_notices_single_active
ON important_notices ((active))
WHERE active = TRUE;

-- -----------------------------
-- Events / registrations / payments / certificates
-- -----------------------------
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'other' CHECK (type IN ('workshop','hackathon','talk','meetup','competition','other')),
  date TIMESTAMPTZ NOT NULL,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  venue TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'offline' CHECK (mode IN ('online','offline','hybrid')),
  poster_url TEXT,
  registration_deadline TIMESTAMPTZ,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  registered_count INTEGER NOT NULL DEFAULT 0 CHECK (registered_count >= 0),
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  organizer TEXT,
  eligibility TEXT,
  certificate_available BOOLEAN NOT NULL DEFAULT FALSE,
  contact_name TEXT,
  contact_phone TEXT,
  fee NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events(date ASC);
CREATE INDEX IF NOT EXISTS idx_events_registration_open ON events(registration_open, date ASC);

DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at
BEFORE UPDATE ON events
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  roll_no TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  college TEXT,
  semester TEXT,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('registered','cancelled','pending_payment','confirmed')),
  attendance TEXT NOT NULL DEFAULT 'pending' CHECK (attendance IN ('pending','present','absent')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_registrations_event_id ON registrations(event_id, registered_at DESC);
CREATE INDEX IF NOT EXISTS idx_registrations_student_id ON registrations(student_id, registered_at DESC);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status);

-- One active registration per student/event (matches app logic)
CREATE UNIQUE INDEX IF NOT EXISTS uq_registrations_active_student_event
ON registrations(student_id, event_id)
WHERE status IN ('registered','confirmed','pending_payment');

DROP TRIGGER IF EXISTS trg_registrations_updated_at ON registrations;
CREATE TRIGGER trg_registrations_updated_at
BEFORE UPDATE ON registrations
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  registration_id TEXT NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  gateway TEXT NOT NULL DEFAULT 'none' CHECK (gateway IN ('none','razorpay','manual')),
  gateway_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_registration_id ON payments(registration_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
CREATE TRIGGER trg_payments_updated_at
BEFORE UPDATE ON payments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  registration_id TEXT REFERENCES registrations(id) ON DELETE SET NULL,
  event_title TEXT NOT NULL,
  student_name TEXT NOT NULL,
  issued_at TIMESTAMPTZ,
  certificate_url TEXT,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('available','processing','not_eligible')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificates_student_id ON certificates(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_certificates_event_id ON certificates(event_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_certificates_event_student ON certificates(event_id, student_id);

DROP TRIGGER IF EXISTS trg_certificates_updated_at ON certificates;
CREATE TRIGGER trg_certificates_updated_at
BEFORE UPDATE ON certificates
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------
-- Contacts / BTech resources / ideas / quote
-- -----------------------------
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  "group" TEXT NOT NULL CHECK ("group" IN ('faculty','student_lead','team','general')),
  department TEXT,
  phone TEXT,
  email TEXT,
  photo_url TEXT,
  socials JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contacts_group_order ON contacts("group", sort_order ASC, name ASC);

DROP TRIGGER IF EXISTS trg_contacts_updated_at ON contacts;
CREATE TRIGGER trg_contacts_updated_at
BEFORE UPDATE ON contacts
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS btech_resources (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('academic_calendar','syllabus','exam','study_material','link','other')),
  title TEXT NOT NULL,
  description TEXT,
  department TEXT,
  semester TEXT,
  url TEXT,
  file_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_btech_resources_category ON btech_resources(category, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_btech_resources_dept_sem ON btech_resources(department, semester);

DROP TRIGGER IF EXISTS trg_btech_resources_updated_at ON btech_resources;
CREATE TRIGGER trg_btech_resources_updated_at
BEFORE UPDATE ON btech_resources
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','reviewing','accepted','declined')),
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  review_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_ideas_status_created_at ON ideas(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ideas_creator_created_at ON ideas(created_by_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_ideas_updated_at ON ideas;
CREATE TRIGGER trg_ideas_updated_at
BEFORE UPDATE ON ideas
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS quote_overrides (
  id TEXT PRIMARY KEY DEFAULT 'active_quote',
  text TEXT NOT NULL,
  attribution TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_quote_overrides_updated_at ON quote_overrides;
CREATE TRIGGER trg_quote_overrides_updated_at
BEFORE UPDATE ON quote_overrides
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------
-- Notification settings / reminders / audit
-- -----------------------------
CREATE TABLE IF NOT EXISTS notification_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_notification_settings_updated_at ON notification_settings;
CREATE TRIGGER trg_notification_settings_updated_at
BEFORE UPDATE ON notification_settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS reminder_sends (
  id BIGSERIAL PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_key TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_id, user_id, reminder_key)
);

CREATE INDEX IF NOT EXISTS idx_reminder_sends_sent_at ON reminder_sends(sent_at DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT,
  target_id TEXT,
  target_type TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_type_created_at ON audit_log(type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor_created_at ON audit_log(actor_id, created_at DESC);

-- -----------------------------
-- Games (from docs/db/games.sql, integrated)
-- -----------------------------
CREATE TABLE IF NOT EXISTS game_config (
  game_id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO game_config (game_id, enabled) VALUES
  ('word-guess', true),
  ('mini-sudoku', true),
  ('number-merge', true),
  ('memory-match', true),
  ('logic-gates', true),
  ('tech-quiz', true)
ON CONFLICT (game_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS game_scores (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES game_config(game_id) ON DELETE RESTRICT,
  mode TEXT NULL,
  size TEXT NULL,
  score INTEGER NULL CHECK (score >= 0),
  time_ms INTEGER NULL CHECK (time_ms >= 0),
  won BOOLEAN NULL,
  moves INTEGER NULL CHECK (moves >= 0),
  attempts INTEGER NULL CHECK (attempts >= 0),
  level INTEGER NULL CHECK (level >= 0),
  daily_date_key DATE NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT game_scores_daily_key_required
    CHECK (
      (game_id IN ('word-guess', 'mini-sudoku') AND daily_date_key IS NOT NULL)
      OR (game_id NOT IN ('word-guess', 'mini-sudoku') AND daily_date_key IS NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_game_scores_daily_user_day
  ON game_scores (game_id, user_id, daily_date_key)
  WHERE daily_date_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_game_scores_game_created
  ON game_scores (game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_scores_game_daily
  ON game_scores (game_id, daily_date_key, created_at DESC)
  WHERE daily_date_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_game_scores_user_game_created
  ON game_scores (user_id, game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_scores_game_score
  ON game_scores (game_id, score DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_game_scores_game_time
  ON game_scores (game_id, time_ms ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS game_stats (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES game_config(game_id) ON DELETE RESTRICT,
  played INTEGER NOT NULL DEFAULT 0 CHECK (played >= 0),
  wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
  best_score INTEGER NULL,
  best_time_ms INTEGER NULL,
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  best_streak INTEGER NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  last_played_date DATE NULL,
  last_win_date DATE NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, game_id)
);

CREATE INDEX IF NOT EXISTS idx_game_stats_game_best_score
  ON game_stats (game_id, best_score DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_game_stats_game_best_time
  ON game_stats (game_id, best_time_ms ASC NULLS LAST);

COMMIT;
