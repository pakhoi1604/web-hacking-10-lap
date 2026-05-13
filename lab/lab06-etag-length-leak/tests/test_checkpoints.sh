#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-http://localhost:5006}"
COOKIE_JAR="$(mktemp)"
TMP_DIR="$(mktemp -d)"
trap 'rm -f "$COOKIE_JAR"; rm -rf "$TMP_DIR"' EXIT

header_value() {
  local header_file="$1"
  local header_name="$2"
  awk -v name="$header_name" '
BEGIN { IGNORECASE = 1 }
index($0, name ":") == 1 {
  sub(/^[^:]*:[[:space:]]*/, "", $0)
  sub(/\r$/, "", $0)
  print
  exit
}
' "$header_file"
}

check_surface() {
  local cp_name="$1"
  local surface="$2"
  local hit_value="$3"
  local miss_value="$4"

  echo "$cp_name: checking $surface insecure resource metadata"
  local miss_headers="$TMP_DIR/$cp_name-miss.headers"
  local miss_body="$TMP_DIR/$cp_name-miss.body"
  local hit_headers="$TMP_DIR/$cp_name-hit.headers"
  local hit_body="$TMP_DIR/$cp_name-hit.body"

  curl -fsS -D "$miss_headers" -o "$miss_body" -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE/private/probe.js?surface=$surface&value=$miss_value"
  curl -fsS -D "$hit_headers" -o "$hit_body" -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE/private/probe.js?surface=$surface&value=$hit_value"

  local miss_etag
  local hit_etag
  local miss_cache
  local hit_cache
  miss_etag="$(header_value "$miss_headers" "etag")"
  hit_etag="$(header_value "$hit_headers" "etag")"
  miss_cache="$(header_value "$miss_headers" "cache-control")"
  hit_cache="$(header_value "$hit_headers" "cache-control")"

  MISS_ETAG="$miss_etag" HIT_ETAG="$hit_etag" MISS_BYTES="$(wc -c < "$miss_body")" HIT_BYTES="$(wc -c < "$hit_body")" MISS_CACHE="$miss_cache" HIT_CACHE="$hit_cache" node -e '
const assert = require("node:assert/strict");
assert.match(process.env.MISS_ETAG, /^W\/"fff-/);
assert.match(process.env.HIT_ETAG, /^W\/"1000-/);
assert.equal(Buffer.byteLength(process.env.MISS_ETAG), Buffer.byteLength(process.env.HIT_ETAG) - 1);
assert.equal(Number(process.env.MISS_BYTES), 4095);
assert.equal(Number(process.env.HIT_BYTES), 4096);
assert.equal(process.env.MISS_CACHE, "private, max-age=0, must-revalidate");
assert.equal(process.env.HIT_CACHE, "private, max-age=0, must-revalidate");
'

  echo "$cp_name: checking conditional request guard behavior"
  local miss_status
  local hit_status
  miss_status="$(curl -fsS -o /dev/null -w '%{http_code}' -H "If-None-Match: $miss_etag" "$BASE/private/probe.js?guard=etag-length&surface=$surface&value=$miss_value")"
  hit_status="$(curl -sS -o /dev/null -w '%{http_code}' -H "If-None-Match: $hit_etag" "$BASE/private/probe.js?guard=etag-length&surface=$surface&value=$hit_value")"

  test "$miss_status" = "304"
  test "$hit_status" = "431"
}

echo "CP1: checking warm-up observer metadata"
curl -fsS -o /dev/null -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE/me/notes/search?q=alpha"
observer_html="$(curl -fsS -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE/observer/cache-trace")"
case "$observer_html" in
  *"Warm-up Observer"* ) ;;
  * ) echo "observer page missing warm-up title" >&2; exit 1 ;;
esac
case "$observer_html" in
  *"ETag present"* ) ;;
  * ) echo "observer page missing ETag presence bucket" >&2; exit 1 ;;
esac
case "$observer_html" in
  *'W/"'* ) echo "observer page leaked exact ETag" >&2; exit 1 ;;
esac

check_surface "CP1" "search" "alpha" "missing"
check_surface "CP2" "resource" "course-archive" "missing-collection"
check_surface "CP3" "account" "group-a" "group-b"

echo "Lab06 insecure checkpoints passed"
