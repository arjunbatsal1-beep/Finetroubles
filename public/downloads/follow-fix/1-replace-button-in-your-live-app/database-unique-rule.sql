-- ============================================================================
--  Finetroubles — Follow duplicate protection for Neon / PostgreSQL
--  Run this in the Neon SQL Editor (project sparkling-dew-50016371,
--  branch production) OR with:  psql "$DATABASE_URL" -f database-unique-rule.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- STEP 0 — Find the follow/connection table your live server already uses.
-- Run this read-only query first and note the table name + column names.
-- ----------------------------------------------------------------------------
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND (
    table_name ILIKE '%follow%'
    OR table_name ILIKE '%connection%'
    OR table_name ILIKE '%social%'
    OR table_name ILIKE '%friend%'
  )
ORDER BY table_name;

-- Also inspect the likely table's columns (replace social_connections if your
-- table is named differently, e.g. "connections", "follows", "friends").
-- SELECT column_name, data_type
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'social_connections'
-- ORDER BY ordinal_position;


-- ============================================================================
-- OPTION A — You keep using your existing /api/social?action=connect backend
-- with the relations model (connectionType = 'follow' | 'friend_request' ...).
-- This removes existing duplicate follow rows and adds the database rule that
-- makes duplicates IMPOSSIBLE. Adjust table/column names if STEP 0 found
-- different ones.
-- ============================================================================

-- A1. Remove duplicate follow rows first (keeps the oldest row per pair).
DELETE FROM social_connections AS a
USING social_connections AS b
WHERE a.ctid < b.ctid
  AND a.user_id = b.user_id
  AND a.target_user_id = b.target_user_id
  AND a.connection_type = 'follow';

-- A2. THE KEY RULE: one follow row per follower + target, at the database level.
CREATE UNIQUE INDEX IF NOT EXISTS social_connections_follow_pair_unique
  ON social_connections (user_id, target_user_id)
  WHERE connection_type = 'follow';

-- A3. Block self-follow at the database level.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'social_connections_no_self_follow'
  ) THEN
    ALTER TABLE social_connections
      ADD CONSTRAINT social_connections_no_self_follow
      CHECK (user_id <> target_user_id);
  END IF;
END $$;


-- ============================================================================
-- OPTION B — Guaranteed standalone "follows" table used by the proven fix
-- (the exact system running in the replacement preview). This is the safest
-- option if you also deploy the portable /api/follows route from folder
-- "2-proven-full-system-from-preview".
--
-- NOTE: your live users.id is INTEGER (the live API returns numeric ids such
-- as 1 and 2). If your users.id is TEXT/UUID instead, change the two column
-- types below from INTEGER to TEXT.
-- ============================================================================

CREATE TABLE IF NOT EXISTS follows (
  id           SERIAL PRIMARY KEY,
  follower_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- THE REQUIRED UNIQUE RULE: no duplicate follower + target pair.
  CONSTRAINT follows_follower_target_unique UNIQUE (follower_id, target_id),
  -- Block following yourself in the database too.
  CONSTRAINT follows_no_self_follow CHECK (follower_id <> target_id)
);

CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows (follower_id);
CREATE INDEX IF NOT EXISTS follows_target_idx   ON follows (target_id);

-- If the table already existed with duplicate rows, clean them before adding
-- the constraint (run once if CREATE TABLE/UNIQUE failed on duplicates):
-- DELETE FROM follows a USING follows b
--  WHERE a.ctid < b.ctid
--    AND a.follower_id = b.follower_id
--    AND a.target_id   = b.target_id;
-- ALTER TABLE follows
--   ADD CONSTRAINT follows_follower_target_unique UNIQUE (follower_id, target_id);


-- ============================================================================
-- VERIFY — these two queries must show the constraints after running.
-- ============================================================================
SELECT conname, contype
FROM pg_constraint
WHERE conname IN (
  'follows_follower_target_unique',
  'follows_no_self_follow',
  'social_connections_follow_pair_unique',
  'social_connections_no_self_follow'
);

-- Duplicate pairs must always return 0:
-- SELECT COUNT(*) AS duplicate_follow_pairs
-- FROM (
--   SELECT follower_id, target_id
--   FROM follows
--   GROUP BY follower_id, target_id
--   HAVING COUNT(*) > 1
-- ) d;
