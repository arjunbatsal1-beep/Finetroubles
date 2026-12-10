# Install the fixed Follow button into your live Finetroubles app

These steps are written in simple English. Your live app is a Next.js App Router
project. Your Profile page is at route **`/Profile`**
(so the file is most likely `app/Profile/page.tsx` or
`src/app/Profile/page.tsx`, possibly split into a `ProfileClient` component).

---

## Step 1 — Add the new button component

Copy **`FollowButton.tsx`** from this folder into:

- `src/components/FollowButton.tsx` if your project has a `src/` folder, **or**
- `components/FollowButton.tsx` if it does not.

It uses `lucide-react`, which your live bundle already includes.

---

## Step 2 — Replace the old button on the Profile page

Find the old block (this is the code recovered from your live site, reformatted
to source style):

```tsx
// BEFORE — old, buggy button in app/Profile/page.tsx
<Button
  onClick={async () => {
    setFollowOverride((v) => !v);
    await api("/api/social?action=connect", {
      method: "POST",
      body: JSON.stringify({ target_id: user.id, type: "follow" }),
    });
    toast.success(isFollowing ? "Unfollowed" : "Following");
    refetch();
  }}
>
  <UserPlus className="h-4 w-4" />
  {isFollowing ? "Unfollow" : "Follow"}
</Button>
```

Replace it with:

```tsx
// AFTER — fixed button
import { FollowButton } from "@/components/FollowButton";

// inside the Profile component:
const relations = data?.relations ?? [];
const isFollowing = relations.some(
  (r: { connectionType: string }) => r.connectionType === "follow"
);

<FollowButton
  targetId={user.id}
  targetName={user.fullName}
  initialFollowing={isFollowing}
  onChanged={() => refetch()}
/>
```

Notes:

- `user.id` is the numeric id from `GET /api/social?action=profile&id=...`
  (your live API returns ids like `1`, `2`).
- `refetch()` is your existing React Query refetch for the profile query
  (the recovered code calls `J.refetch()`).
- The same component can replace Follow buttons on Explore, wall cards, and the
  People/Friends tab — pass each user's `id` and initial follow state.

---

## Step 3 — Add the database unique rule in Neon

Open **`database-unique-rule.sql`** in this folder.

1. Run **STEP 0** query to confirm whether your current follow data lives in
   `social_connections` / `connections` / `follows`.
2. Run **OPTION A** against your existing `connectionType = 'follow'` table
   (it deletes duplicate rows, then creates the partial unique index and the
   no-self-follow check).
3. If you prefer the guaranteed standalone table used by the tested preview,
   run **OPTION B** (`follows` with `UNIQUE (follower_id, target_id)`).

You can run the SQL in the Neon web SQL Editor for project
`sparkling-dew-50016371` (branch `production`), or from your terminal:

```bash
psql "$DATABASE_URL" -f database-unique-rule.sql
```

---

## Step 4 (recommended) — Make the server action idempotent

Add the handler from **`social-connect-patch.ts`** to your existing
`app/api/social/route.ts` `action === "connect"` branch. It keeps the same URL
and auth, adds a per-pair PostgreSQL transaction lock, uses
`ON CONFLICT DO NOTHING`, honors `expected_action`, and recounts
`followers_count`.

If you skip this step, the new button still blocks double taps in the browser
and works with your current toggle endpoint; the SQL unique index is the
server-side safety net.

---

## Step 5 — Deploy to production

From your project folder:

```bash
npx vercel --prod
```

Or push to your GitHub repo (`arjunbatsal1-beep/Finetroubles`) and let the
Vercel Git integration deploy. The GitHub repo is currently empty — pushing the
full code is **Task 2**.

---

## Test it live after deploy

1. Open any Profile that is not yours (for example `/Profile?id=2`).
2. Tap **Follow** once → it becomes **Following**.
3. Tap **Following** → it becomes **Follow** again.
4. Tap it very fast 8–10 times → only ONE row exists in Neon:

```sql
SELECT follower_id, target_id, COUNT(*)
FROM follows
GROUP BY follower_id, target_id
HAVING COUNT(*) > 1;   -- must return 0 rows
```
