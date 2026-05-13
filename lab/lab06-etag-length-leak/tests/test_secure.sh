#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-http://localhost:5006}"
COOKIE_JAR="$(mktemp)"
HEADERS="$(mktemp)"
BODY="$(mktemp)"
trap 'rm -f "$COOKIE_JAR" "$HEADERS" "$BODY"' EXIT

echo "CP3: checking secure product route cache behavior"
curl -fsS -D "$HEADERS" -o "$BODY" -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE/me/notes/search?q=alpha"
grep -qi '^cache-control: no-store' "$HEADERS"
if grep -qi '^etag:' "$HEADERS"; then
  echo "secure product route unexpectedly returned ETag" >&2
  exit 1
fi

echo "CP3: checking secure private probe cache behavior"
curl -fsS -D "$HEADERS" -o "$BODY" -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE/private/probe.js?guard=etag-length&query=alpha"
grep -qi '^cache-control: no-store' "$HEADERS"
if grep -qi '^etag:' "$HEADERS"; then
  echo "secure private probe unexpectedly returned ETag" >&2
  exit 1
fi

echo "Lab06 secure checkpoints passed"
