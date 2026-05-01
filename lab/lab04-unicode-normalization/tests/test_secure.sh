#!/usr/bin/env bash
set -u

BASE="${BASE:-http://127.0.0.1:5004}"
GREEN="\033[0;32m"; RED="\033[0;31m"; YELLOW="\033[1;33m"; NC="\033[0m"
FAILS=0
pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; FAILS=$((FAILS + 1)); }
info() { echo -e "${YELLOW}[INFO]${NC} $1"; }

echo ""
echo "===== Lab 04: Secure Mode Regression ====="

info "Health check"
OUT=$(curl -s "$BASE/health")
echo "$OUT" | grep -q '"mode":"secure"' && pass "Victim up in secure mode" || fail "Victim mode unexpected: $OUT"

info "CP3 / U-ID-001: secure mode blocks NFC/NFD duplicate account"
curl -s -X POST "$BASE/api/register" --data-urlencode "username=café" --data-urlencode "password=first" >/tmp/lab04_secure_id_a.json
OUT=$(curl -s -X POST "$BASE/api/register" --data-urlencode "username=café" --data-urlencode "password=second")
echo "$OUT" | grep -q "canonical username already exists" && pass "U-ID-001 PASS" || fail "U-ID-001 FAIL: $OUT"

info "U-ACL-001: secure profile lookup keeps session and canonical account aligned"
COOKIE="/tmp/lab04_secure_cookie.txt"
curl -s -c "$COOKIE" -X POST "$BASE/api/login" --data-urlencode "username=café" --data-urlencode "password=first" >/tmp/lab04_secure_login.json
OUT=$(curl -s -b "$COOKIE" "$BASE/api/profile/caf%C3%A9")
echo "$OUT" | grep -q '"returnedUsername":"café"' && echo "$OUT" | grep -q '"bypassedCanonicalProfile":false' \
  && pass "U-ACL-001 PASS" || fail "U-ACL-001 FAIL: $OUT"

info "U-ID-003/U-ID-004: secure mode blocks mixed-script confusable account IDs"
OUT=$(curl -s -X POST "$BASE/api/register" --data-urlencode "username=pаypal" --data-urlencode "password=pw")
echo "$OUT" | grep -Eq "mixed-script|confusable" && pass "confusable policy PASS" || fail "confusable policy FAIL: $OUT"

info "U-URL-001: secure mode blocks fullwidth slash route escape"
OUT=$(curl -s "$BASE/docs/%EF%BC%8Fadmin")
echo "$OUT" | grep -q "canonical route escapes" && ! echo "$OUT" | grep -q "FLAG{" \
  && pass "U-URL-001 PASS" || fail "U-URL-001 FAIL: $OUT"

info "U-SCENARIO-001: secure mode blocks scholarship review flag route mismatch"
OUT=$(curl -s "$BASE/docs/%EF%BC%8Fadmin/scholarship-review")
echo "$OUT" | grep -q "canonical route escapes" && ! echo "$OUT" | grep -q "FLAG{" \
  && pass "U-SCENARIO-001 PASS" || fail "U-SCENARIO-001 FAIL: $OUT"

info "U-URL-003: secure mode rejects double-encoded path controls"
OUT=$(curl -s "$BASE/docs/%252fadmin")
echo "$OUT" | grep -q "double-encoded" && pass "U-URL-003 PASS" || fail "U-URL-003 FAIL: $OUT"

info "U-AUTH-002: password field is not normalized like username"
curl -s -X POST "$BASE/api/register" --data-urlencode "username=unicodepass" --data-urlencode "password=K" >/tmp/lab04_secure_password.json
OUT=$(curl -s -X POST "$BASE/api/login" --data-urlencode "username=unicodepass" --data-urlencode "password=K")
echo "$OUT" | grep -q "invalid credentials" && pass "U-AUTH-002 PASS" || fail "U-AUTH-002 FAIL: $OUT"

echo ""
echo "===== Done ====="
exit "$FAILS"
