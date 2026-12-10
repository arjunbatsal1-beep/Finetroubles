# Finetroubles — Follow Button Fix (Task 1)

This folder is the **drop-in replacement for the Follow button on your LIVE app**
(<https://finetroubles.vercel.app>).

I inspected your live site and recovered the exact current Follow button from
its deployed JavaScript. It lives on the **Profile** page and does this on every
click:

```jsx
// OLD code currently running on finetroubles.vercel.app/Profile
onClick={async () => {
  setFollowOverride((v) => !v); // instant visual flip, no lock
  await api("/api/social?action=connect", {
    method: "POST",
    body: JSON.stringify({ target_id: user.id, type: "follow" }),
  });
  toast.success(isFollowing ? "Unfollowed" : "Following"); // stale value
  refetch();
}}
```

### Why it felt broken

1. **Fast double-taps raced.** Nothing blocked a second tap, so two requests
   could run at the same time. The server always received the same
   `type: "follow"` toggle, which could insert duplicates or flip the state
   straight back.
2. **The label/toast used stale state**, and the optimistic flip fought with the
   `useEffect` that copied `relations` into local state.
3. **There was no database unique rule on follower + target**, so Postgres did
   not stop duplicate rows.

### What the replacement does

- Tap **Follow** → saves once and shows **Following** (hover shows **Unfollow**).
- Tap **Following** → unfollows and shows **Follow** again.
- A synchronous per-person lock + 450 ms cooldown blocks fast double-taps in the
  browser before React re-renders.
- The button sends the explicit intent (`expected_action: "follow" | "unfollow"`).
- The database gets `UNIQUE (follower_id, target_id)` and a no-self-follow rule,
  plus a transaction + advisory lock on the server so even 10 simultaneous
  requests produce exactly **one** row and **zero** duplicates.

---

## Choose how to install

### Option 1 — Replace only the button in your existing app (smallest change)

Open folder **`1-replace-button-in-your-live-app/`** and follow
**`INSTALL.md`**. You only add one component file, change one button on your
Profile page, and run one SQL file in Neon. Your existing
`/api/social?action=connect` keeps working; the extra safety fields are ignored
by the old server until you optionally add `social-connect-patch.ts`.

### Option 2 — Use the proven full system from the preview

Folder **`2-proven-full-system-from-preview/`** contains the exact tested code
running in the replacement preview in this workspace (FollowProvider,
FollowButton, transactional follow service, API routes, Drizzle schema). Copy
those into your repo if you want the complete, framework-level fix with the
live verification panel.

### Option 3 — Let me push it to GitHub / deploy (Task 2)

This workspace is **not logged in** to your GitHub
(`arjunbatsal1-beep/Finetroubles`, currently empty) or Vercel, and there is no
`DATABASE_URL` for your Neon project here (the sandbox uses a local database).
To let me push all code to GitHub and deploy to production directly, add a
**GitHub token** (and optionally a **Vercel token** + your Neon `DATABASE_URL`)
as environment secrets for this workspace, then send the next task.
Alternatively, download the ZIP from the preview page
**`/follow-fix`** and push it yourself with the commands in the root
`README.md`.

---

All wording in the UI stays simple English, matching your request.
