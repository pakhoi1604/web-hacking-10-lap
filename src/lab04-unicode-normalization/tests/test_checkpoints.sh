#!/usr/bin/env bash
set -u

BASE="${BASE:-http://127.0.0.1:5004}"
GREEN="\033[0;32m"; RED="\033[0;31m"; YELLOW="\033[1;33m"; NC="\033[0m"
FAILS=0
pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; FAILS=$((FAILS + 1)); }
info() { echo -e "${YELLOW}[INFO]${NC} $1"; }
urlencode() {
  node -e 'process.stdout.write(encodeURIComponent(process.argv[1]))' "$1"
}

CP1_USER_A="${CP1_USER_A:-café}"
CP1_PASS_A="${CP1_PASS_A:-first}"
CP1_USER_B="${CP1_USER_B:-café}"
CP1_PASS_B="${CP1_PASS_B:-second}"
CP1_USER_A_ENCODED="$(urlencode "$CP1_USER_A")"

echo ""
echo "===== Lab 04: Unicode Normalization Checkpoints ====="

info "Health check"
OUT=$(curl -s "$BASE/health")
echo "$OUT" | grep -q '"mode":"insecure"' && pass "Victim up in insecure mode" || fail "Victim mode unexpected: $OUT"

info "CP1 / U-ACL-001: lookalike usernames bypass profile ACL after canonical lookup"
COOKIE="/tmp/lab04_cp1_cookie.txt"
curl -s -X POST "$BASE/api/register" --data-urlencode "username=$CP1_USER_A" --data-urlencode "password=$CP1_PASS_A" --data-urlencode "displayName=CP1 First Student" >/tmp/lab04_cp1_a.json
curl -s -c "$COOKIE" -X POST "$BASE/api/login" --data-urlencode "username=$CP1_USER_A" --data-urlencode "password=$CP1_PASS_A" >/tmp/lab04_cp1_login.json
curl -s -X POST "$BASE/api/register" --data-urlencode "username=$CP1_USER_B" --data-urlencode "password=$CP1_PASS_B" --data-urlencode "displayName=CP1 Second Student" >/tmp/lab04_cp1_b.json
OUT=$(curl -s -b "$COOKIE" "$BASE/api/profile/$CP1_USER_A_ENCODED")
echo "$OUT" | node -e '
const body = require("fs").readFileSync(0, "utf8");
let data;
try {
  data = JSON.parse(body);
} catch (error) {
  console.error("profile response is not valid JSON");
  process.exit(1);
}
const acl = data.acl || {};
const account = data.account || {};
const ok = data.ok === true
  && acl.checked === "raw username before canonical profile lookup"
  && acl.bypassedCanonicalProfile === true
  && acl.sessionUsername === acl.requestedUsername
  && acl.returnedUsername !== acl.sessionUsername
  && acl.requestedCanonicalUsername === acl.returnedCanonicalUsername
  && account.username === acl.returnedUsername;
if (!ok) {
  console.error(JSON.stringify({
    ok: data.ok,
    checked: acl.checked,
    sessionUsername: acl.sessionUsername,
    requestedUsername: acl.requestedUsername,
    returnedUsername: acl.returnedUsername,
    requestedCanonicalUsername: acl.requestedCanonicalUsername,
    returnedCanonicalUsername: acl.returnedCanonicalUsername,
    bypassedCanonicalProfile: acl.bypassedCanonicalProfile,
    accountUsername: account.username
  }));
  process.exit(1);
}
' \
  && pass "CP1 PASS" || fail "CP1 FAIL: $OUT"

info "CP2 / U-SCENARIO-001: decode/normalize policy mismatch reaches scholarship review flag"
OUT=$(curl -s "$BASE/docs/%EF%BC%8Fadmin/scholarship-review")
echo "$OUT" | grep -q "FLAG{unicode_scholarship_review_route_mismatch}" && pass "CP2 PASS" || fail "CP2 FAIL: $OUT"

info "Support / U-AUTH-001: canonical login can bind to the second raw account"
OUT=$(curl -s -X POST "$BASE/api/login" --data-urlencode "username=$CP1_USER_A" --data-urlencode "password=$CP1_PASS_B")
echo "$OUT" | EXPECTED_USERNAME="$CP1_USER_B" node -e '
const expected = process.env.EXPECTED_USERNAME;
const body = require("fs").readFileSync(0, "utf8");
let data;
try {
  data = JSON.parse(body);
} catch (error) {
  process.exit(1);
}
if (!data.ok || !data.account || data.account.username !== expected) {
  process.exit(1);
}
' && pass "U-AUTH-001 PASS" || fail "U-AUTH-001 FAIL: $OUT"

info "Support / U-DIAG-003: observe raw code points and normalized forms"
OUT=$(curl -s -G "$BASE/api/inspect" --data-urlencode "value=café")
echo "$OUT" | grep -q '"U+0301"' && echo "$OUT" | grep -q '"NFC":"café"' \
  && pass "U-DIAG-003 PASS" || fail "U-DIAG-003 FAIL: $OUT"

info "Support / U-DIAG-001: diagnostics escape HTML-significant input"
OUT=$(curl -s -G "$BASE/api/inspect" --data-urlencode "value=<script>")
echo "$OUT" | grep -q '&lt;script&gt;' && pass "U-DIAG-001 PASS" || fail "U-DIAG-001 FAIL: $OUT"

echo ""
echo "===== Done ====="
exit "$FAILS"
