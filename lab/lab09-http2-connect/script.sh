#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# `client` is the student skeleton (panics until attacker/attack.go is filled).
# Set LAB09_CLIENT=client-solution to drive the reference build instead.
CLIENT="${LAB09_CLIENT:-client}"

# Secure (defense) compose overlays. Config A = RBAC default-deny; +strict = config
# B (allow_connect:false).
SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)
STRICT=("${SECURE[@]}" -f docker-compose.secure-strict.yml)

# The insecure CP1/CP2/CP2b assume the vulnerable victim proxy. If a defense
# (secure) run left the secure proxy up, a bare `docker compose exec` would hit it
# and the insecure lesson would silently behave "secure". Re-assert the insecure
# proxy (idempotent) so the exec always targets the victim.
ensure_insecure() { docker compose up -d proxy >/dev/null 2>&1; }

wait_ready() { # $@ = compose -f files
  for _ in $(seq 1 15); do
    docker compose "$@" exec -T proxy curl -sf http://127.0.0.1:9901/ready 2>/dev/null | grep -q LIVE && return 0
    sleep 2
  done
  echo "proxy did not report /ready = LIVE" >&2; return 1
}

case "${1:-help}" in
  up)
    docker compose up -d --build
    ;;
  down)
    docker compose down --remove-orphans
    ;;
  reset)
    docker compose down -v --remove-orphans && docker compose up -d --build
    ;;
  config)
    docker compose config
    ;;
  logs)
    docker compose logs -f
    ;;
  test)
    npm test
    ;;
  cp1)
    # Multiplexing: one scan -> capture.pcap holds 1 TCP flow, many CONNECT streams.
    ensure_insecure
    docker compose exec attacker "$CLIENT" -mode scan
    echo "open capture/capture.pcap in Wireshark (Decode As -> HTTP2 on port 10000)"
    ;;
  cp2)
    # Tunnel to the internal-only service and read the flag.
    ensure_insecure
    docker compose exec attacker "$CLIENT" -mode tunnel -target internal-a:80
    ;;
  cp2b)
    # Oracle: open (200) / closed (503) / throttled (connection-limit backpressure).
    ensure_insecure
    echo "# scan (respects the cap):"
    docker compose exec attacker "$CLIENT" -mode scan
    echo "# throttle (exceeds the cap -> connection torn down):"
    docker compose exec attacker "$CLIENT" -mode throttle
    ;;
  cp3|secure)
    # CP3 defense: RBAC default-deny (config A). Same attacker, now refused.
    docker compose down >/dev/null 2>&1 || true
    docker compose "${SECURE[@]}" up -d --build
    wait_ready "${SECURE[@]}"
    echo "# tunnel via client-solution (expect: CONNECT failed: status 403, no flag):"
    docker compose "${SECURE[@]}" exec -T attacker client-solution -mode tunnel -target internal-a:80 || true
    echo "# proof RBAC (not a broken proxy) refused it:"
    docker compose "${SECURE[@]}" logs proxy 2>&1 | grep "rbac_access_denied" | tail -1 || true
    echo "# return to the insecure lab with: ./script.sh down && ./script.sh up"
    ;;
  secure-strict)
    # CP3 root-cause posture: allow_connect:false (config B). CONNECT never upgraded.
    docker compose down >/dev/null 2>&1 || true
    docker compose "${STRICT[@]}" up -d --build
    wait_ready "${STRICT[@]}"
    echo "# tunnel via client-solution (expect: CONNECT failed: status 403, no tunnel):"
    docker compose "${STRICT[@]}" exec -T attacker client-solution -mode tunnel -target internal-a:80 || true
    echo "# return to the insecure lab with: ./script.sh down && ./script.sh up"
    ;;
  regression)
    # M3 gate: one-command before/after differential. Brings each stack up fresh,
    # drives client-solution, asserts vulnerable-reproduces / patched-refuses, and
    # writes evidence/regression/summary.json. Exits non-zero if any row fails.
    npm run regression
    ;;
  term)
    # Print the loopback-only web terminal URL for students.
    echo "open the web terminal in your browser: http://127.0.0.1:7681"
    ;;
  smoke)
    docker compose config >/dev/null
    npm test
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up      Build/start the insecure stack (detached)
  ./script.sh down    Stop/reset the stack
  ./script.sh reset   Full reset: down -v + rebuild + up (detached)
  ./script.sh logs    Follow container logs
  ./script.sh config  Validate Compose syntax
  ./script.sh test    Run static + (LAB09_RUNTIME=1) runtime contract tests
  ./script.sh cp1     CP1 — multiplexing evidence (scan + pcap)
  ./script.sh cp2     CP2 — tunnel to internal-a and read the flag
  ./script.sh cp2b    CP2b — open/closed/throttled oracle
  ./script.sh cp3     CP3 — defense (RBAC default-deny); same attack now refused
  ./script.sh secure          alias of cp3
  ./script.sh secure-strict   CP3 root-cause posture (allow_connect:false)
  ./script.sh regression  M3 gate: automated before/after + evidence/regression/summary.json
  ./script.sh term    Print the web terminal URL (http://127.0.0.1:7681)
  ./script.sh smoke   Static checks + compose status

Note: cp1/cp2/cp2b run the `client` skeleton, which panics until you complete
attacker/attack.go (answers in docs/CP*.md). To run the reference build instead:
  LAB09_CLIENT=client-solution ./script.sh cp1
cp3/secure/secure-strict switch the stack (they `down` first) and drive
client-solution; cp1/cp2/cp2b auto-restore the insecure proxy before running.
USAGE
    ;;
esac
