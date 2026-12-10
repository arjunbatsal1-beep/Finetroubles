#!/usr/bin/env bash
# Finetroubles — detect which deployment credentials are present.
# It only prints whether a secret is SET (and its length). It NEVER prints the value.
set +e
cd "$(dirname "$0")/.." || exit 1

echo "=================================================="
echo " Finetroubles · credential check"
echo "=================================================="

found_any=0
check_env () {
  local name="$1"
  local val="${!name}"
  if [ -n "$val" ]; then
    echo "  FOUND    ${name}  (set, length ${#val})"
    found_any=1
  else
    echo "  MISSING  ${name}"
  fi
}

echo "[1] Environment variables"
for n in GITHUB_TOKEN GH_TOKEN GITHUB_PAT VERCEL_TOKEN VERCEL_SCOPE NEON_DATABASE_URL NEON_API_KEY DATABASE_URL; do
  check_env "$n"
done

echo
echo "[2] Matching env names (names only, values hidden)"
env | cut -d= -f1 | grep -iE 'github|vercel|neon|token|secret|database_url|^pg' | sort -u | sed 's/^/  /' || echo "  (none)"

echo
echo "[3] Project .env keys (values hidden)"
if [ -f .env ]; then
  sed -E 's/=.*/=<set>/' .env | sed 's/^/  /'
else
  echo "  no .env file"
fi

echo
echo "[4] CLI auth / secret folders"
if command -v gh >/dev/null 2>&1; then gh auth status 2>&1 | sed 's/^/  /' | head -8; else echo "  gh CLI: not installed (OK - use GITHUB_TOKEN over HTTPS/API)"; fi
if command -v vercel >/dev/null 2>&1; then vercel whoami 2>&1 | sed 's/^/  /' | head -3; else echo "  vercel CLI: not installed (OK - use 'npx vercel --token')"; fi
for p in /run/secrets /var/run/secrets "$HOME/.vercel" "$HOME/.config/gh" "$HOME/.config/vercel"; do
  [ -e "$p" ] && echo "  EXISTS  $p"
done

echo
echo "[5] Network reachability"
curl -s -o /dev/null -w "  api.github.com    -> HTTP %{http_code}\n" -m 15 https://api.github.com 2>&1
curl -s -o /dev/null -w "  api.vercel.com    -> HTTP %{http_code}\n" -m 15 https://api.vercel.com 2>&1
curl -s -o /dev/null -w "  console.neon.tech -> HTTP %{http_code}\n" -m 15 https://console.neon.tech 2>&1

echo
if [ "$found_any" -eq 1 ]; then
  echo "RESULT: at least one credential is present. Ready to run the deploy plan."
else
  echo "RESULT: no GITHUB_TOKEN / VERCEL_TOKEN / NEON_DATABASE_URL detected yet."
fi
