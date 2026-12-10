# What I need to finish Task 1 (live) + Task 2 (GitHub) myself

This workspace can build, test, and run the whole Finetroubles app, but it is a
**separate sandbox**. It is not logged in to your GitHub, Vercel, or Neon, so I
cannot push or change the live production app without one of the credentials
below. Run `bash ops/check-secrets.sh` any time to see what the sandbox can
currently see (values are never printed).

> Safety: prefer **short-lived tokens (7 days)** with the smallest scope below.
> Paste them in this chat as one line, for example `GITHUB_TOKEN=github_pat_...`,
> or add them to the workspace Secrets/Environment panel with these exact names.
> I keep pasted secrets in `/tmp` for the session only, never write them into
> code or git, and mask them in command output. Revoke them after I confirm
> everything is live.

---

## 1) GITHUB_TOKEN — needed for Task 2 (push/backup to `arjunbatsal1-beep/Finetroubles`)

Fastest fine-grained token (recommended):

1. Open <https://github.com/settings/personal-access-tokens/new>
2. **Token name:** `finetroubles-backup`
3. **Expiration:** 7 days
4. **Resource owner:** `arjunbatsal1-beep`
5. **Repository access:** Only select repositories → **Finetroubles**
6. **Repository permissions → Contents:** **Read and write** (Metadata read-only is added automatically). Nothing else needed.
7. Generate and copy the `github_pat_...` value.

Classic token alternative: <https://github.com/settings/tokens/new> → tick the
single **`repo`** scope → copy `ghp_...`.

What I will do with it:

- Add the remote and push the ready `main` branch (93+ files, Follow fix + the
  `/follow-fix` replacement kit) to the currently EMPTY repo.
- If you also give Vercel, push the exact final patched code.

**Minimum to make progress right now = `GITHUB_TOKEN` only.**

---

## 2) VERCEL_TOKEN — needed if you want me to deploy to `finetroubles.vercel.app`

1. Open <https://vercel.com/account/tokens>
2. **Create Token** → name `finetroubles-deploy`
3. **Scope:** your personal account, or the **team that owns the Finetroubles project**
4. **Expiration:** 7 days → copy the token.
5. If the project is under a team, also send the team slug as `VERCEL_SCOPE=...`
   (I can list projects once authenticated if you are unsure).

What I will do with it:

- List projects/deployments to find the live `finetroubles` project and its
  production deployment.
- Try to **recover your original app source from the current Vercel deployment
  files API**, so I can patch the REAL `/Profile` Follow button (keeping Games,
  Coins, Dating, NGN, etc.) instead of replacing the whole app.
- Link the project, deploy the patched build to production, and verify
  `https://finetroubles.vercel.app`.

Important honesty note: the code fully present in THIS workspace is the complete
validated Finetroubles build made here (feed, stories, reels, groups,
messages/calls, $32 marketplace space, gifts, bots, themes, admin/map,
languages/currency, and the proven Follow fix). Your older live app's original
source is not in this chat and the GitHub repo is empty. If Vercel source
recovery is not complete, the reliable source for the EXACT original app is
your old chat project or your computer folder — upload it here and I will patch
only the Follow button. Otherwise I can ship this validated build as the new
production app (first to a preview URL, then promote to your domain on your OK).

---

## 3) NEON_DATABASE_URL — needed to put the unique rule on YOUR real follow table

1. Open <https://console.neon.tech> → org `org-billowing-feather-65677991`
   → project **`sparkling-dew-50016371`** → branch **production**.
2. Click **Connect** and copy the **pooled** connection string:
   `postgresql://<user>:<password>@ep-sparkling-dew-xxxx-pooler.<region>.aws.neon.tech/neondb?sslmode=require`
3. Send it as `NEON_DATABASE_URL=...`.

What I will do with it (production-safe, additive only):

- Inspect your real follow/connection table (likely `social_connections` with
  `connection_type = 'follow'`, per the live API).
- Remove only exact duplicate follow rows (keeping the oldest).
- Add `UNIQUE (follower_id, target_id)` (or the matching partial unique index on
  your existing table) and the no-self-follow check.
- Run the concurrent double-tap verification against the real database and
  report `duplicate_pairs = 0`.
- I will **never drop or recreate your tables**.

Alternative: a Neon **API key** (`NEON_API_KEY`) from
<https://console.neon.tech/app/settings/api-keys> — but the direct connection
string is enough for the SQL work. If you prefer the rebuilt app to use a
fresh separate database, create a new Neon branch/database and send that URL
instead, so my schema never touches your current production tables.

---

## The moment credentials arrive — my execution plan

1. `bash ops/check-secrets.sh` — detect exactly which of the three are present.
2. With `GITHUB_TOKEN`: push the committed `main` to
   `arjunbatsal1-beep/Finetroubles` (Task 2) and report the commit + repo URL.
3. With `VERCEL_TOKEN`: locate the live project/deployment; attempt source
   recovery; apply the surgical Follow fix (or deploy the validated build to a
   preview first); promote to production only after checks pass.
4. With `NEON_DATABASE_URL`: apply + verify the unique rule on the real data.
5. Re-run typegen, `tsc --noEmit`, `npm run build`, and the production health
   check, then send you the live link.

### Quick list you can copy and fill

```text
GITHUB_TOKEN=github_pat_...
VERCEL_TOKEN=...
VERCEL_SCOPE=...        # only if the Vercel project is under a team
NEON_DATABASE_URL=postgresql://...neon.tech/...?sslmode=require
```

Minimum to move now: **`GITHUB_TOKEN`**. Full "you do everything" set: all three.
