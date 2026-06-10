#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-http://localhost:5006}"
COOKIE_JAR="$(mktemp)"
TMP_DIR="$(mktemp -d)"
trap 'rm -f "$COOKIE_JAR"; rm -rf "$TMP_DIR"' EXIT

CP1_MISS="/me/notes/search?q=no-such-volume&view=detailed"
CP1_HIT="/me/notes/search?q=release&view=detailed"
CP2_CANDIDATES=(
  "/me/notes/search?q=FLAG%7Bm&view=detailed"
  "/me/notes/search?q=FLAG%7Bx&view=detailed"
  "/me/notes/search?q=FLAG%7Br&view=detailed"
  "/me/notes/search?q=FLAG%7B7&view=detailed"
)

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

etag_size_hex() {
  local etag="$1"
  ETAG="$etag" node -e '
const match = /^W\/"([0-9a-f]+)-/.exec(process.env.ETAG || "");
if (!match) process.exit(1);
console.log(match[1]);
'
}

check_first_load() {
  local label="$1"
  local route="$2"
  local headers="$TMP_DIR/$label.headers"
  local body="$TMP_DIR/$label.body"

  curl -fsS -D "$headers" -o "$body" -c "$COOKIE_JAR" -b "$COOKIE_JAR" "$BASE$route"
  local etag
  local cache
  etag="$(header_value "$headers" "etag")"
  cache="$(header_value "$headers" "cache-control")"
  if [[ "$cache" != "private, max-age=0, must-revalidate" ]]; then
    echo "$label returned unexpected Cache-Control: $cache" >&2
    exit 1
  fi
  if [[ -z "$etag" ]]; then
    echo "$label did not return an ETag" >&2
    exit 1
  fi
  printf '%s\n' "$etag"
}

check_revalidation_status() {
  local label="$1"
  local route="$2"
  local etag="$3"
  local expected="$4"

  local result
  result="$(curl -sS -o /dev/null -w '%{http_code}' -H "If-None-Match: $etag" -b "$COOKIE_JAR" "$BASE$route")"
  if [[ "$result" != "$expected" ]]; then
    echo "$label expected revalidation status $expected, got $result" >&2
    exit 1
  fi
}

route_with_nav() {
  local route="$1"
  local length="$2"
  local filler
  filler="$(printf '%*s' "$length" '' | tr ' ' 'n')"
  if [[ "$route" == *\?* ]]; then
    printf '%s&nav=%s\n' "$route" "$filler"
  else
    printf '%s?nav=%s\n' "$route" "$filler"
  fi
}

revalidation_status() {
  local route="$1"
  local etag="$2"

  curl -sS -o /dev/null -w '%{http_code}' -H "If-None-Match: $etag" -b "$COOKIE_JAR" "$BASE$route"
}

echo "CP1: checking detailed private notes search metadata"
miss_etag="$(check_first_load "cp1-miss" "$CP1_MISS")"
hit_etag="$(check_first_load "cp1-hit" "$CP1_HIT")"
miss_hex="$(etag_size_hex "$miss_etag")"
hit_hex="$(etag_size_hex "$hit_etag")"

MISS_HEX="$miss_hex" HIT_HEX="$hit_hex" MISS_ETAG="$miss_etag" HIT_ETAG="$hit_etag" node -e '
const assert = require("node:assert/strict");
const miss = Number.parseInt(process.env.MISS_HEX, 16);
const hit = Number.parseInt(process.env.HIT_HEX, 16);
assert.ok(miss < 0x1000, `miss body should be below 0x1000, got ${process.env.MISS_HEX}`);
assert.ok(hit >= 0x1000, `hit body should be at or above 0x1000, got ${process.env.HIT_HEX}`);
assert.equal(Buffer.byteLength(process.env.MISS_ETAG), Buffer.byteLength(process.env.HIT_ETAG) - 1);
'

check_revalidation_status "CP1 miss" "$CP1_MISS" "$miss_etag" "304"
check_revalidation_status "CP1 hit" "$CP1_HIT" "$hit_etag" "304"

echo "CP2: checking bounded candidate set has one long validator bucket"
long_count=0
long_route=""
long_etag=""
short_route=""
short_etag=""
for route in "${CP2_CANDIDATES[@]}"; do
  label="$(printf '%s' "$route" | tr -c 'A-Za-z0-9' '-')"
  etag="$(check_first_load "$label" "$route")"
  hex="$(etag_size_hex "$etag")"
  if HEX="$hex" node -e 'process.exit(Number.parseInt(process.env.HEX, 16) >= 0x1000 ? 0 : 1)'; then
    long_count=$((long_count + 1))
    long_route="$route"
    long_etag="$etag"
  else
    if [[ -z "$short_route" ]]; then
      short_route="$route"
      short_etag="$etag"
    fi
    check_revalidation_status "$route" "$route" "$etag" "304"
  fi
done

if [[ "$long_count" -ne 1 ]]; then
  echo "expected exactly one CP2 candidate in the long validator bucket, got $long_count" >&2
  exit 1
fi

echo "CP2: calibrating request-size component for 431 boundary"
calibrated_length=""
for length in $(seq 0 2400); do
  short_status="$(revalidation_status "$(route_with_nav "$short_route" "$length")" "$short_etag")"
  long_status="$(revalidation_status "$(route_with_nav "$long_route" "$length")" "$long_etag")"
  if [[ "$short_status" == "304" && "$long_status" == "431" ]]; then
    calibrated_length="$length"
    break
  fi
done

if [[ -z "$calibrated_length" ]]; then
  echo "could not find request-size calibration where short stays 304 and long returns 431" >&2
  exit 1
fi

for route in "${CP2_CANDIDATES[@]}"; do
  label="$(printf '%s' "$route" | tr -c 'A-Za-z0-9' '-')"
  etag="$(check_first_load "$label-boundary" "$route")"
  hex="$(etag_size_hex "$etag")"
  status="$(revalidation_status "$(route_with_nav "$route" "$calibrated_length")" "$etag")"
  if HEX="$hex" node -e 'process.exit(Number.parseInt(process.env.HEX, 16) >= 0x1000 ? 0 : 1)'; then
    if [[ "$status" != "431" ]]; then
      echo "$route expected calibrated long request to return 431, got $status" >&2
      exit 1
    fi
  elif [[ "$status" != "304" ]]; then
    echo "$route expected calibrated short request to return 304, got $status" >&2
    exit 1
  fi
done

echo "Lab06 insecure checkpoints passed"
