#!/usr/bin/env bash
# ============================================================================
# Finetroubles - one command to: fix the database, push to GitHub, deploy.
#
#   STEP=all       run everything (default)
#   STEP=sql       only apply the Follow fix to Neon
#   STEP=git       only push code to GitHub
#   STEP=vercel    only deploy to production
#
# Required environment variables (never commit these):
#   NEON_DATABASE_URL   postgresql://...  (Neon branch "production")
#   GITHUB_TOKEN        github_pat_...    (Contents: read and write)
#   VERCEL_TOKEN        vercel token      (deploy to your project)
#
# Optional:
#   VERCEL_SCOPE        your Vercel team slug (only if the project is in a team)
#   VERCEL_PROJECT      project name       (default: finetroubles)
#   GITHUB_REPO         owner/repo         (default: arjunbatsal1-beep/Finetroubles)
#   GIT_FORCE=1         overwrite a GitHub repo that already has commits
# ============================================================================

set -euo pipefail

STEP="${STEP:-all}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

GITHUB_REPO="${GITHUB_REPO:-arjunbatsal1-beep/Finetroubles}"
VERCEL_PROJECT="${VERCEL_PROJECT:-finetroubles}"
GIT_BRANCH="${GIT_BRANCH:-main}"

ok()   { printf '\033[32m  OK  \033[0m %s\n' "$*"; }
info() { printf '\033[36m  ..  \033[0m %s\n' "$*"; }
warn() { printf '\033[33m  !!  \033[0m %s\n' "$*"; }
fail() { printf '\033[31m FAIL \033[0m %s\n' "$*"; exit 1; }

need() { [ -n "${!1:-}" ] || fail "Missing environment variable: $1"; }

hr() { printf '\n\033[1m%s\033[0m\n' "──────────────────────────────────────────────────────────"; }

# ---------------------------------------------------------------------------
# STEP 1 — Database fix on Neon
# ---------------------------------------------------------------------------
run_sql() {
  hr; printf '\033[1mSTEP 1/3  Fix the Follow table on Neon (production)\033[0m\n'; hr
  need NEON_DATABASE_URL
  [ -f "follow-fix/01-database-fix.sql" ] || fail "follow-fix/01-database-fix.sql not found"

  local url="$NEON_DATABASE_URL"
  case "$url" in *sslmode=*) ;; *) url="${url}?sslmode=require";; esac

  info "Testing database connection..."
  psql "$url" -c "select current_database(), current_user;" >/dev/null \
    || fail "Could not connect to Neon. Check NEON_DATABASE_URL."

  ok "Connected to Neon"
  info "Applying follow-fix/01-database-fix.sql (safe to run twice)..."
  psql "$url" -v ON_ERROR_STOP=1 -f "follow-fix/01-database-fix.sql"

  info "Verifying constraints..."
  psql "$url" -t -c "
    select conname || ' -> ' || contype
    from pg_constraint
    where conname in ('follows_follower_target_unique','follows_no_self_follow')
    order by conname;"

  local dups
  dups="$(psql "$url" -t -A -c "
    select count(*) from (
      select follower_id, target_id from follows
      group by follower_id, target_id having count(*) > 1
    ) d;")"
  [ "${dups//[^0-9]/}" = "0" ] || fail "Duplicate follow rows still exist ($dups)."
  ok "Unique rule active, 0 duplicate follow rows"
}

# ---------------------------------------------------------------------------
# STEP 2 — Push code to GitHub
# ---------------------------------------------------------------------------
run_git() {
  hr; printf '\033[1mSTEP 2/3  Push code to github.com/%s\033[0m\n' "$GITHUB_REPO"; hr
  need GITHUB_TOKEN

  git init -q 2>/dev/null || true
  git config user.name  "${GIT_USER_NAME:-Finetroubles Deploy}"
  git config user.email "${GIT_USER_EMAIL:-deploy@finetroubles.app}"
  git config commit.gpgsign false 2>/dev/null || true

  info "Staging files (.gitignore hides node_modules, .next and .env)..."
  git add -A
  git diff --cached --quiet && warn "Nothing new to commit" || {
    git commit -q -m "Fix Follow button: unique DB rule + double-tap lock

- Tap Follow -> Following, tap Following -> Follow (unfollow)
- UNIQUE (follower_id, target_id) blocks duplicate rows in Postgres
- CHECK (follower_id <> target_id) blocks self-follow
- Server uses a transaction + advisory lock + ON CONFLICT DO NOTHING
- Client blocks fast double taps (ref lock + 320ms cooldown)
- Drop-in FollowButton works with or without FollowProvider"
    ok "Committed"
  }

  git branch -M "$GIT_BRANCH" 2>/dev/null || true

  local clean_url="https://github.com/${GITHUB_REPO}.git"
  local auth_url="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPO}.git"

  if git remote get-url origin >/dev/null 2>&1; then
    git remote set-url origin "$auth_url"
  else
    git remote add origin "$auth_url"
  fi

  info "Pushing to origin/$GIT_BRANCH ..."
  if [ "${GIT_FORCE:-0}" = "1" ]; then
    git push -u origin "$GIT_BRANCH" --force --quiet
  else
    git push -u origin "$GIT_BRANCH" --quiet || fail \
      "Push rejected — the GitHub repo already has commits. Re-run with GIT_FORCE=1 to overwrite them."
  fi

  # Never leave the token saved on disk
  git remote set-url origin "$clean_url"
  ok "Code is on GitHub: https://github.com/${GITHUB_REPO}"
}

# ---------------------------------------------------------------------------
# STEP 3 — Deploy to Vercel production
# ---------------------------------------------------------------------------
run_vercel() {
  hr; printf '\033[1mSTEP 3/3  Deploy to Vercel production\033[0m\n'; hr
  need VERCEL_TOKEN

  export VERCEL_TOKEN
  local link_args=(link --yes --project "$VERCEL_PROJECT")
  [ -n "${VERCEL_SCOPE:-}" ] && link_args+=(--scope "$VERCEL_SCOPE")

  info "Linking to the Vercel project '$VERCEL_PROJECT'..."
  npx --yes vercel@latest "${link_args[@]}" 2>&1 | tail -5

  info "Building and deploying to production (this takes ~1-2 minutes)..."
  npx --yes vercel@latest deploy --prod --yes 2>&1 | tee /tmp/vercel-deploy.log | tail -20

  local url
  url="$(grep -oE 'https://[a-z0-9.-]+\.vercel\.app' /tmp/vercel-deploy.log | tail -1 || true)"
  [ -n "$url" ] || url="https://${VERCEL_PROJECT}.vercel.app"
  ok "Deployed: $url"
  info "Open https://finetroubles.vercel.app and hard refresh (Ctrl/Cmd + Shift + R)"
}

hr
printf '\033[1m Finetroubles deploy\033[0m\n'
printf ' STEP=%s   REPO=%s   PROJECT=%s\n' "$STEP" "$GITHUB_REPO" "$VERCEL_PROJECT"

case "$STEP" in
  all)    run_sql; run_git; run_vercel ;;
  sql)    run_sql ;;
  git)    run_git ;;
  vercel) run_vercel ;;
  *)      fail "STEP must be all, sql, git or vercel" ;;
esac

hr; printf '\033[32mDone.\033[0m\n'
