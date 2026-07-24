#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

command="${1:-up}"

# Poll the host-published entrypoint until it answers (image has no curl; use
# the node runtime that already runs the tests).
wait_for() {
  url="$1"
  for _ in $(seq 1 30); do
    if node -e "fetch('${url}').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "target did not become healthy within 30 seconds: ${url}" >&2
  exit 1
}

case "$command" in
  # ── Insecure victim (docker-compose.yml, host 127.0.0.1:5000) ──────────────
  up)
    docker compose up -d --build
    ;;
  down)
    docker compose down
    ;;
  reset)
    docker compose down -v && docker compose up -d --build
    ;;
  logs)
    docker compose logs -f
    ;;

  # ── Secure defense (docker-compose.secure.yml, host 127.0.0.1:5001) ────────
  up-secure)
    docker compose -f docker-compose.secure.yml up -d --build
    ;;
  down-secure)
    docker compose -f docker-compose.secure.yml down
    ;;
  reset-secure)
    docker compose -f docker-compose.secure.yml down -v && docker compose -f docker-compose.secure.yml up -d --build
    ;;
  logs-secure)
    docker compose -f docker-compose.secure.yml logs -f
    ;;

  # ── Exploit runner against a running target ────────────────────────────────
  run)
    wait_for "http://127.0.0.1:5000/"
    BASE_URL="${BASE_URL:-http://127.0.0.1:5000}" TARGET=insecure \
      EVIDENCE_DIR="evidence/insecure" node tests/exfil-replay.mjs
    ;;
  run-secure)
    wait_for "http://127.0.0.1:5001/"
    BASE_URL="${BASE_URL:-http://127.0.0.1:5001}" TARGET=secure \
      EVIDENCE_DIR="evidence/secure" node tests/exfil-replay.mjs
    ;;

  # ── One-command M3 differential gate ───────────────────────────────────────
  regress)
    node tests/regression.mjs
    ;;

  # ── Static + unit checks (no long-lived containers) ────────────────────────
  check)
    docker compose config >/dev/null
    docker compose -f docker-compose.secure.yml config >/dev/null
    node --test tests/*.test.mjs
    ;;

  *)
    echo "Usage: $0 {up|down|reset|logs|up-secure|down-secure|reset-secure|logs-secure|run|run-secure|regress|check}" >&2
    exit 64
    ;;
esac
