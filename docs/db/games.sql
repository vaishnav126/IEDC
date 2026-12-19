-- Games feature schema (IEDC TEC CONNECT)
-- Target: at least 100 active students (small scale). Designed so API routes can switch
-- from the in-memory repo (web/src/lib/repos/games.ts) to real DB without changing handlers.
-- NOTE: users table is assumed to exist (see existing migrations). Add show_on_leaderboard there.

BEGIN;

-- User preference (privacy)
ALTER TABLE IF EXISTS users
  ADD COLUMN IF NOT EXISTS show_on_leaderboard boolean NOT NULL DEFAULT true;

-- Per-game configuration
CREATE TABLE IF NOT EXISTS game_config (
  game_id text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO game_config (game_id, enabled) VALUES
  ('word-guess', true),
  ('mini-sudoku', true),
  ('number-merge', true),
  ('memory-match', true),
  ('logic-gates', true),
  ('tech-quiz', true)
ON CONFLICT (game_id) DO NOTHING;

-- Individual score submissions (append-only; admin may delete bad rows)
CREATE TABLE IF NOT EXISTS game_scores (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES game_config(game_id) ON DELETE RESTRICT,
  mode text NULL,                 -- e.g. easy/medium/hard, daily-6x6, 4x4
  size text NULL,                 -- e.g. 4x3, 4x4, 6x4, 6x6
  score integer NULL CHECK (score >= 0),
  time_ms integer NULL CHECK (time_ms >= 0),
  won boolean NULL,
  moves integer NULL CHECK (moves >= 0),
  attempts integer NULL CHECK (attempts >= 0),
  level integer NULL CHECK (level >= 0),
  daily_date_key date NULL,       -- IST date key for daily games
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Daily games: one submission per user per game per IST day.
  CONSTRAINT game_scores_daily_key_required
    CHECK (
      (game_id IN ('word-guess', 'mini-sudoku') AND daily_date_key IS NOT NULL)
      OR (game_id NOT IN ('word-guess', 'mini-sudoku') AND daily_date_key IS NULL)
    )
);

-- Enforces "one daily submission per user per day" (only for daily rows).
CREATE UNIQUE INDEX IF NOT EXISTS uq_game_scores_daily_user_day
  ON game_scores (game_id, user_id, daily_date_key)
  WHERE daily_date_key IS NOT NULL;

-- Leaderboard / lookup indexes (cover period+game reads)
CREATE INDEX IF NOT EXISTS idx_game_scores_game_created
  ON game_scores (game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_scores_game_daily
  ON game_scores (game_id, daily_date_key, created_at DESC)
  WHERE daily_date_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_game_scores_user_game_created
  ON game_scores (user_id, game_id, created_at DESC);
-- Score-oriented indexes (small table; useful for top-N by game)
CREATE INDEX IF NOT EXISTS idx_game_scores_game_score
  ON game_scores (game_id, score DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_game_scores_game_time
  ON game_scores (game_id, time_ms ASC, created_at ASC);

-- Aggregated per-user per-game stats (server source of truth)
CREATE TABLE IF NOT EXISTS game_stats (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES game_config(game_id) ON DELETE RESTRICT,
  played integer NOT NULL DEFAULT 0 CHECK (played >= 0),
  wins integer NOT NULL DEFAULT 0 CHECK (wins >= 0),
  best_score integer NULL,
  best_time_ms integer NULL,
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  last_played_date date NULL, -- IST date key
  last_win_date date NULL,    -- IST date key
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game_id)
);

CREATE INDEX IF NOT EXISTS idx_game_stats_game_best_score
  ON game_stats (game_id, best_score DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_game_stats_game_best_time
  ON game_stats (game_id, best_time_ms ASC NULLS LAST);

COMMIT;

-- Notes / limitations (casual leaderboard):
-- - Plausibility checks are enforced in API code (rules.ts); DB constraints are the final guard.
-- - No real anti-cheat beyond plausibility limits + auth + rate limiting.
-- - Leaderboard display uses first name + last initial and semester; "Anonymous" when
--   users.show_on_leaderboard is false. Email/phone/photo/ids are never returned.
-- - For 100+ students, the indexes above keep per-request reads bounded. Leaderboard endpoints
--   also use a short server cache (30-60s) and paginated/limited responses.
