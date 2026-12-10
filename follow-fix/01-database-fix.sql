-- ============================================================================
-- Finetroubles · Task 1 · Follow button database fix
-- Run this on your Neon database (branch: production).
--
-- How to run (pick one):
--   1) Neon dashboard -> SQL Editor -> paste this file -> Run
--   2) psql "postgresql://..." -f follow-fix/01-database-fix.sql
--
-- Safe to run more than once (idempotent).
-- ============================================================================

-- STEP 1 — Remove duplicate follow rows that already exist.
-- Keeps the oldest row for each (follower, target) pair.
DELETE FROM follows a
USING follows b
WHERE a.id > b.id
  AND a.follower_id = b.follower_id
  AND a.target_id = b.target_id;

-- STEP 2 — Remove any accidental self-follow rows.
DELETE FROM follows WHERE follower_id = target_id;

-- STEP 3 — Add the unique rule (follower + target) and the self-follow block.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'follows_follower_target_unique'
  ) THEN
    ALTER TABLE follows
      ADD CONSTRAINT follows_follower_target_unique UNIQUE (follower_id, target_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'follows_no_self_follow'
  ) THEN
    ALTER TABLE follows
      ADD CONSTRAINT follows_no_self_follow CHECK (follower_id <> target_id);
  END IF;
END $$;

-- STEP 4 — Make follower/following counts match reality.
UPDATE users u
SET
  followers_count = COALESCE((SELECT COUNT(*)::int FROM follows f WHERE f.target_id = u.id), 0),
  following_count = COALESCE((SELECT COUNT(*)::int FROM follows f WHERE f.follower_id = u.id), 0);

-- ============================================================================
-- VERIFY (run these and check the results)
-- ============================================================================

-- Should show both constraint names:
--   follows_follower_target_unique  | UNIQUE CONSTRAINT
--   follows_no_self_follow          | CHECK
SELECT conname, contype
FROM pg_constraint
WHERE conname IN ('follows_follower_target_unique', 'follows_no_self_follow');

-- Should return 0 duplicates and 0 self-follows:
SELECT
  (SELECT COUNT(*) FROM (
     SELECT follower_id, target_id
     FROM follows
     GROUP BY follower_id, target_id
     HAVING COUNT(*) > 1
   ) d)                                   AS duplicate_pairs,
  (SELECT COUNT(*) FROM follows
   WHERE follower_id = target_id)         AS self_follows;

-- Manual proof that duplicates are now impossible (both should FAIL with an error):
-- INSERT INTO follows (follower_id, target_id) VALUES ('user-a', 'user-b');
-- INSERT INTO follows (follower_id, target_id) VALUES ('user-a', 'user-b');  -- duplicate
-- INSERT INTO follows (follower_id, target_id) VALUES ('user-a', 'user-a');  -- self-follow
