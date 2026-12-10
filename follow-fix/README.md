# Follow button fix — install into your existing Finetroubles app

Simple English. About 10 minutes. Nothing else in your app needs to change.

What you get:

- Tap **Follow** → button becomes **Following**.
- Tap **Following** → you unfollow, button becomes **Follow**.
- Fast double-taps cannot create two rows.
- Postgres itself refuses duplicate follows and self-follows.

---

## Step 1 — Copy 5 files into your app

Copy from this `follow-fix/` folder into your project:

| From (`follow-fix/`)            | To (your app)                          |
| ------------------------------- | -------------------------------------- |
| `follow-service.ts`             | `src/lib/follow-service.ts`            |
| `api-follows-route.ts`          | `src/app/api/follows/route.ts`         |
| `api-follows-toggle-route.ts`   | `src/app/api/follows/toggle/route.ts`  |
| `FollowProvider.tsx`            | `src/components/FollowProvider.tsx`    |
| `FollowButton.tsx`              | `src/components/FollowButton.tsx`      |

If you already have a file at one of those paths, back it up first
(for example rename it to `FollowButton.old.tsx`).

`lucide-react` is needed for the small icons:

```bash
npm install lucide-react
```

---

## Step 2 — Add the database rules (Neon)

Run `follow-fix/01-database-fix.sql` on your Neon **production** branch.

- Neon dashboard → your project → **SQL Editor** → paste the file → **Run**.
- It is safe to run twice.
- It also deletes any duplicate follows you already have, then adds:
  - `follows_follower_target_unique` → `UNIQUE (follower_id, target_id)`
  - `follows_no_self_follow` → `CHECK (follower_id <> target_id)`

If you use Drizzle and prefer code, this is the same thing:

```ts
// src/db/schema.ts
import { pgTable, serial, text, timestamp, unique, check, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const follows = pgTable(
  "follows",
  {
    id: serial("id").primaryKey(),
    followerId: text("follower_id").notNull(),
    targetId: text("target_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("follows_follower_target_unique").on(t.followerId, t.targetId),
    check("follows_no_self_follow", sql`${t.followerId} <> ${t.targetId}`),
    index("follows_follower_idx").on(t.followerId),
    index("follows_target_idx").on(t.targetId),
  ]
);
```

Then run `npx drizzle-kit push`.

> Your table must have `follower_id` and `target_id` columns (the Drizzle names
> above). If your columns are named differently, either rename them or change
> the two names in `follow-service.ts`.

---

## Step 3 — Point the toggle route at your login

Open `src/app/api/follows/toggle/route.ts`. Near the top there is one line to check:

```ts
import { getCurrentUser } from "@/lib/auth";
```

`getCurrentUser()` must return the signed-in user, or `null`.

- If your app already has a helper like that → keep this line.
- If yours is named differently (for example `auth()`, `getSession()`, `getServerSession()`),
  change those two lines:

```ts
const viewer = await getSession();      // <- your helper
if (!viewer) { /* return 401 */ }
// and use viewer.id instead of viewer.id  (same name in most apps)
```

---

## Step 4 — Replace your old Follow button

Find where your old button is used, for example:

```tsx
<FollowButton userId={post.authorId} />
```

Change only the import so it uses the fixed button:

```tsx
import { FollowButton } from "@/components/FollowButton";
```

If your old component has a different name, keep your JSX and alias the import:

```tsx
import { FollowButton as FixedFollowButton } from "@/components/FollowButton";

// then in JSX:
<FixedFollowButton userId={post.authorId} targetName={post.authorName} />
```

The new button accepts the common prop names, so most old buttons work unchanged:

| Prop you may already pass | Works? |
| ------------------------- | ------ |
| `targetId`                | ✅     |
| `userId`                  | ✅     |
| `targetUserId`            | ✅     |
| `profileId`               | ✅     |
| `id`                      | ✅     |
| `targetName` (optional)   | ✅     |

It works even **without** `FollowProvider` — it loads and saves follow state by itself.

### Optional: one shared follow state for the whole app

Wrap your layout (or your feed) once:

```tsx
"use client";
import { FollowProvider } from "@/components/FollowProvider";

export function AppShell({ children, viewerId, followingIds, counts }: any) {
  return (
    <FollowProvider
      viewerId={viewerId}
      initialFollowingIds={followingIds ?? []}
      initialCounts={counts ?? {}}
      initialIntegrity={{
        totalFollowRows: 0,
        duplicatePairs: 0,
        uniqueConstraintActive: true,
        noSelfFollowActive: true,
        recentLogs: [],
      }}
    >
      {children}
    </FollowProvider>
  );
}
```

Now following someone in one place updates the button everywhere instantly.

---

## Step 5 — If you want to keep your own API route

You do not have to use `/api/follows/toggle`. Inside your existing route, call the
same safe engine:

```ts
import { executeFollowMutation, FollowServiceError } from "@/lib/follow-service";

export async function POST(req: Request) {
  const viewer = await getCurrentUser();          // your auth helper
  if (!viewer) {
    return Response.json({ ok: false, error: "Please sign in." }, { status: 401 });
  }

  const { targetId, expectedAction } = await req.json();

  try {
    const result = await executeFollowMutation({
      followerId: viewer.id,
      targetId,
      expectedAction,          // "follow" or "unfollow" — what the tap meant
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof FollowServiceError) {
      return Response.json({ ok: false, error: err.message }, { status: err.status });
    }
    return Response.json({ ok: false, error: "Could not update follow." }, { status: 500 });
  }
}
```

---

## Step 6 — Test it

1. Run your app and open any profile or post.
2. Tap **Follow** → it should say **Following**. Refresh the page → still **Following**.
3. Tap **Following** → it should say **Follow**. Refresh → still **Follow**.
4. Tap **Follow** very fast 5–10 times → only one follow is saved.

Check the database:

```sql
SELECT COUNT(*) AS total_follows FROM follows;

SELECT follower_id, target_id, COUNT(*)
FROM follows
GROUP BY follower_id, target_id
HAVING COUNT(*) > 1;   -- must return 0 rows
```

Quick API test (sends 10 taps at once):

```bash
for i in $(seq 1 10); do
  curl -s -X POST http://localhost:3000/api/follows/toggle \
    -H "Content-Type: application/json" \
    -d '{"targetId":"TARGET_USER_ID","expectedAction":"follow"}' &
done; wait
```

All 10 answers should say `isFollowing: true`, and only the first should say
`action: "followed"`. The other 9 say `duplicateBlocked: true`.

---

## Deploy

```bash
git add .
git commit -m "Fix Follow button: unique DB rule + double-tap lock"
git push
vercel --prod          # or let Vercel auto-deploy from GitHub
```

Then hard-refresh `https://finetroubles.vercel.app` (Ctrl/Cmd + Shift + R).

---

## Notes

- `follow_audit_logs` and `notifications` tables are **optional**. The engine
  writes to them when they exist and skips them when they do not.
- Prices, currency, and other app features are not touched by this change.
