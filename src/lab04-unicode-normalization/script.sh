#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Secure (defense) compose overlay: flips the app to the patched canonical-first build.
SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)

case "${1:-help}" in
  up)
    docker compose up -d --build
    echo "victim (insecure): http://127.0.0.1:5004"
    ;;
  down)
    docker compose down --remove-orphans
    ;;
  reset)
    docker compose down -v --remove-orphans && docker compose up -d --build
    echo "victim (insecure): http://127.0.0.1:5004"
    ;;
  secure)
    docker compose down --remove-orphans >/dev/null 2>&1 || true
    docker compose "${SECURE[@]}" up -d --build
    echo "victim (secure): http://127.0.0.1:5004"
    ;;
  config)
    docker compose config >/dev/null && docker compose "${SECURE[@]}" config >/dev/null
    echo "compose OK"
    ;;
  logs)
    docker compose logs -f
    ;;
  test)
    # Local unit tests (no Docker needed): normalization property/unit checks.
    node --test tests/*.test.js
    ;;
  regression|regress)
    # M3 gate: one-command before/after differential. The runner brings the
    # insecure victim and secure defense up in turn on port 5004 (LAB_MODE flip)
    # and asserts CP1/CP2 leak on the victim but neither leaks on the defense.
    # Writes evidence/<target>/.
    node tests/regression.mjs
    ;;
  smoke)
    docker compose config >/dev/null
    docker compose "${SECURE[@]}" config >/dev/null
    node --test tests/*.test.js
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up          Build/start the insecure stack (detached, victim on :5004)
  ./script.sh down        Stop the stack
  ./script.sh reset       Full reset: down -v + rebuild + up (detached)
  ./script.sh secure      Bring up the patched defense build on :5004
  ./script.sh config      Validate both compose profiles
  ./script.sh logs        Follow container logs
  ./script.sh test        Run local normalization unit tests (no Docker)
  ./script.sh regression  M3 gate: automated before/after + evidence/<target>/
  ./script.sh smoke       Static checks + unit tests + compose status

CP1 collides two lookalike usernames past the profile ACL; CP2 smuggles a
fullwidth-solidus docs path into the protected admin route. The secure defense
canonicalizes once, before every security decision.
USAGE
    ;;
esac
