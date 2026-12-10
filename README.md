# Finetroubles

Social media + verified marketplace web app built with Next.js 16, React 19, Tailwind CSS, Drizzle ORM, and PostgreSQL.

## Task 1: Follow Button Fix

- **Toggle behavior**: Tap **Follow** -> turns into **Following**. Tap **Following** -> unfollows and turns back into **Follow**.
- **Database rules (`src/db/schema.ts`)**:
  - `UNIQUE (follower_id, target_id)` (`follows_follower_target_unique`) stops duplicate follows in Postgres.
  - `CHECK (follower_id <> target_id)` (`follows_no_self_follow`) stops self-following at the database level.
- **Race-condition & fast double-tap safety**:
  - `src/components/FollowProvider.tsx` locks each target immediately with a synchronous `useRef` guard plus a short `320ms` cooldown after each request finishes.
  - `src/components/FollowButton.tsx` disables while saving (`aria-busy="true"`).
  - `src/lib/follow-service.ts` wraps writes in a PostgreSQL transaction with `pg_advisory_xact_lock`, uses `ON CONFLICT DO NOTHING`, accepts `expectedAction` (`follow` | `unfollow`), and recalculates follower/following counts straight from `COUNT(*)`.

## Install this fix into the existing app

A ready-to-copy drop-in kit lives in [`follow-fix/`](follow-fix/README.md).
It contains the SQL migration, the follow engine, both API routes, the provider,
and a `FollowButton` that works even without a provider (it also accepts the
common prop names `userId`, `targetUserId`, `profileId`, and `id`).

## Task 2: Push to GitHub

```bash
git init
git add .
git commit -m "Fix Follow button with unique DB rule and double-tap lock"
git branch -M main
git remote add origin https://github.com/arjunbatsal1-beep/Finetroubles.git
git push -u origin main
```

## Push Schema & Deploy to Vercel

```bash
npx drizzle-kit push
npx tsx src/db/seed.ts
npx vercel --prod
```
