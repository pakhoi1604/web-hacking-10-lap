#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# `client` is the student skeleton (panics until attacker/attack.go is filled).
# Set LAB09_CLIENT=client-solution to drive the reference build instead.
CLIENT="${LAB09_CLIENT:-client}"

case "${1:-help}" in
  up)
    docker compose up -d --build
    ;;
  down)
    docker compose down
    ;;
  config)
    docker compose config
    ;;
  test)
    npm test
    ;;
  cp1)
    # Multiplexing: one scan -> capture.pcap holds 1 TCP flow, many CONNECT streams.
    docker compose exec attacker "$CLIENT" -mode scan
    echo "open capture/capture.pcap in Wireshark (Decode As -> HTTP2 on port 10000)"
    ;;
  cp2)
    # Tunnel to the internal-only service and read the flag.
    docker compose exec attacker "$CLIENT" -mode tunnel -target internal-a:80
    ;;
  cp2b)
    # Oracle: open (200) / closed (503) / throttled (connection-limit backpressure).
    echo "# scan (respects the cap):"
    docker compose exec attacker "$CLIENT" -mode scan
    echo "# throttle (exceeds the cap -> connection torn down):"
    docker compose exec attacker "$CLIENT" -mode throttle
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
  ./script.sh config  Validate Compose syntax
  ./script.sh test    Run static + (LAB09_RUNTIME=1) runtime contract tests
  ./script.sh cp1     CP1 — multiplexing evidence (scan + pcap)
  ./script.sh cp2     CP2 — tunnel to internal-a and read the flag
  ./script.sh cp2b    CP2b — open/closed/throttled oracle
  ./script.sh term    Print the web terminal URL (http://127.0.0.1:7681)
  ./script.sh smoke   Static checks + compose status

Note: cp1/cp2/cp2b run the `client` skeleton, which panics until you complete
attacker/attack.go (answers in docs/CP*.md). To run the reference build instead:
  LAB09_CLIENT=client-solution ./script.sh cp1
USAGE
    ;;
esac
