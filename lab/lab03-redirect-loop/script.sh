#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Secure (defense) compose overlay: swaps the victim to the patched defense/ build.
SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)

case "${1:-help}" in
  up)
    docker compose up -d --build
    echo "victim (insecure): http://127.0.0.1:5003"
    ;;
  down)
    docker compose down --remove-orphans
    ;;
  reset)
    docker compose down -v --remove-orphans && docker compose up -d --build
    echo "victim (insecure): http://127.0.0.1:5003"
    ;;
  secure)
    # Bring up the patched defense build on the same host port (5003).
    docker compose down --remove-orphans >/dev/null 2>&1 || true
    docker compose "${SECURE[@]}" up -d --build
    echo "victim (secure): http://127.0.0.1:5003"
    ;;
  config)
    docker compose config >/dev/null && docker compose "${SECURE[@]}" config >/dev/null
    echo "compose OK"
    ;;
  logs)
    docker compose logs -f
    ;;
  test)
    # Manual checkpoint helpers (require a stack already up via ./script.sh up).
    ./tests/test_checkpoints.sh
    ;;
  regression|regress)
    # M3 gate: one-command before/after differential. The runner brings the
    # insecure victim and secure defense up in turn (both bind 5003) and asserts
    # the fake IMDS credential leaks on the victim but NOT on the defense.
    # Writes evidence/regression/summary.json.
    node tests/regression.mjs
    ;;
  smoke)
    docker compose config >/dev/null
    docker compose "${SECURE[@]}" config >/dev/null
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up          Build/start the insecure stack (detached, victim on :5003)
  ./script.sh down        Stop the stack
  ./script.sh reset       Full reset: down -v + rebuild + up (detached)
  ./script.sh secure      Bring up the patched defense build on :5003
  ./script.sh config      Validate both compose profiles
  ./script.sh logs        Follow container logs
  ./script.sh test        Run the manual checkpoint helpers (stack must be up)
  ./script.sh regression  M3 gate: automated before/after + evidence/regression/summary.json
  ./script.sh smoke       Static checks + compose status

The victim fetches attacker-influenced URLs and follows redirects. The insecure
mode leaks the fake IMDS credential via the redirect-loop error path; the secure
defense re-validates the destination at every hop.
USAGE
    ;;
esac
