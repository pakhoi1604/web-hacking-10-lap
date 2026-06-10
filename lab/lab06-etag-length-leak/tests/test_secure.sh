#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-http://localhost:5006}"
COOKIE_JAR="$(mktemp)"
HEADERS="$(mktemp)"
BODY="$(mktemp)"
trap 'rm -f "$COOKIE_JAR" "$HEADERS" "$BODY"' EXIT

check_private_no_store() {
  local label="$1"
  local route="$2"

  echo "CP3: checking secure $label cache behavior"
  curl -fsS -D "$HEADERS" -o "$BODY" -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE$route"
  grep -qi '^cache-control: no-store' "$HEADERS"
  if grep -qi '^etag:' "$HEADERS"; then
    echo "secure $label unexpectedly returned ETag" >&2
    exit 1
  fi
}

check_private_no_store "private notes landing page" "/me/notes"
check_private_no_store "detailed search hit" "/me/notes/search?q=release&view=detailed"
check_private_no_store "bounded candidate route" "/me/notes/search?q=FLAG%7Bm&view=detailed"
check_private_no_store "bounded comparison route" "/me/notes/search?q=FLAG%7Bx&view=detailed"

echo "CP3: checking secure revalidation is non-informative"
long_result="$(curl -sS -o /dev/null -w '%{http_code}' -H 'If-None-Match: W/"1000-oldcache"' -b "$COOKIE_JAR" "$BASE/me/notes/search?q=FLAG%7Bm&view=detailed")"
short_result="$(curl -sS -o /dev/null -w '%{http_code}' -H 'If-None-Match: W/"fff-oldcache"' -b "$COOKIE_JAR" "$BASE/me/notes/search?q=FLAG%7Bx&view=detailed")"
if [[ "$long_result" != "200" || "$short_result" != "200" ]]; then
  echo "secure forced revalidation expected 200/200, got $long_result/$short_result" >&2
  exit 1
fi

echo "CP3: checking public asset caching remains enabled"
curl -fsS -D "$HEADERS" -o "$BODY" "$BASE/styles.css"
grep -qi '^cache-control: public, max-age=300' "$HEADERS"
curl -fsS -D "$HEADERS" -o "$BODY" "$BASE/app.js"
grep -qi '^cache-control: public, max-age=300' "$HEADERS"

echo "Lab06 secure checkpoints passed"
