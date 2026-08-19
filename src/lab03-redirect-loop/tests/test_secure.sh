#!/usr/bin/env bash
set -u

VICTIM="http://localhost:5003"
REDIR="http://redirect-server:5000"
GREEN="\033[0;32m"; RED="\033[0;31m"; YELLOW="\033[1;33m"; NC="\033[0m"
FAILS=0
pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; FAILS=$((FAILS + 1)); }
info() { echo -e "${YELLOW}[INFO]${NC} $1"; }
b64url() {
  python -c 'import base64,sys; print(base64.urlsafe_b64encode(sys.argv[1].encode()).decode().rstrip("="))' "$1"
}
assert_no_leak() {
  output="$1"
  label="$2"

  if echo "$output" | grep -Eq "FLAG\\{|AccessKeyId|SecretAccessKey|FakeSessionToken|169\\.254\\.169\\.254"; then
    fail "$label leaked sensitive diagnostic data: $output"
  else
    pass "$label did not leak sensitive diagnostic data"
  fi
}

echo ""
echo "===== Lab 03: Secure Mode Regression ====="

info "Health check"
OUT=$(curl -s "$VICTIM/health")
echo "$OUT" | grep -q '"mode":"secure"' && pass "Victim running in secure mode" || fail "Victim is not secure: $OUT"

echo ""
info "Login callback still returns dashboard"
OUT=$(curl -s -i -X POST "$VICTIM/login" \
  --data-urlencode "username=user" \
  --data-urlencode "password=manga2024" \
  --data-urlencode "return_url=/dashboard")
echo "$OUT" | grep -q "Location: /auth/callback" && pass "Login PASS" || fail "Login FAIL: $OUT"

OUT=$(curl -s -i -G "$VICTIM/auth/callback" \
  --data-urlencode "return_url=/health")
echo "$OUT" | grep -q "Location: /health" && pass "Health callback redirect PASS" || fail "Health callback redirect FAIL: $OUT"

OUT=$(curl -s -i -G "$VICTIM/auth/callback" \
  --data-urlencode "return_url=https://example.com/")
echo "$OUT" | grep -q "Location: https://example.com/" && pass "External callback redirect PASS" || fail "External callback redirect FAIL: $OUT"

echo ""
info "Direct metadata stays blocked"
OUT=$(curl -s -G "$VICTIM/auth/callback" \
  --data-urlencode "return_url=http://169.254.169.254/latest/meta-data/iam/security-credentials/")
echo "$OUT" | grep -q "blocked host" && pass "Direct block PASS" || fail "Direct block FAIL: $OUT"
assert_no_leak "$OUT" "Direct block"

echo ""
info "Redirect to metadata is blocked before fetch"
ROLE_TARGET=$(b64url "http://169.254.169.254/latest/meta-data/iam/security-credentials/")
OUT=$(curl -s -G "$VICTIM/auth/callback" \
  --data-urlencode "return_url=$REDIR/redir?to=$ROLE_TARGET&stopAt=1")
echo "$OUT" | grep -Eq "blocked host|blocked redirect target" && pass "Redirect target block PASS" || fail "Redirect target block FAIL: $OUT"
assert_no_leak "$OUT" "Redirect target block"

echo ""
info "Unsupported redirect transition does not dump chain"
FINAL_OK=$(b64url "$REDIR/redir?manifest=1")
OUT=$(curl -s -G "$VICTIM/auth/callback" \
  --data-urlencode "return_url=$REDIR/redir?to=$FINAL_OK&stopAt=7")
echo "$OUT" | grep -q "upstream manifest is invalid" && ! echo "$OUT" | grep -q "chain" \
  && pass "Diagnostic suppression PASS" || fail "Diagnostic suppression FAIL: $OUT"
assert_no_leak "$OUT" "Diagnostic suppression"

echo ""
info "Credential target through diagnostic-style chain is blocked"
CREDS_TARGET=$(b64url "http://169.254.169.254/latest/meta-data/iam/security-credentials/FLAG{imds_role_discovery_via_redirect_state}")
OUT=$(curl -s -G "$VICTIM/auth/callback" \
  --data-urlencode "return_url=$REDIR/redir?to=$CREDS_TARGET&stopAt=7")
assert_no_leak "$OUT" "Credential chain"

echo ""
echo "===== Done ====="

exit "$FAILS"
