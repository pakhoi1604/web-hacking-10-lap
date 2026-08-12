#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)
BASE_URL="http://127.0.0.1:5010"

submit() { # submit <corpus-file>
  curl -s -w '\n(http %{http_code})\n' -X POST "$BASE_URL/submit" \
    --data-binary @"corpus/$1" -H 'Content-Type: application/x-yaml'
}

case "${1:-help}" in
  up)
    docker compose up -d --build
    echo "validator-a on $BASE_URL  (executor-b + registry are internal-only)"
    ;;
  down)
    docker compose down --remove-orphans
    ;;
  reset)
    docker compose down -v --remove-orphans && docker compose up -d --build
    ;;
  config)
    docker compose config >/dev/null && echo "compose OK"
    ;;
  logs)
    docker compose logs -f
    ;;
  test)
    node --test tests/*.test.mjs
    ;;
  cp1)
    # CP1 — observe the differential (ground truth). GROUND_TRUTH=1 exposes /debug/parse.
    GROUND_TRUTH=1 docker compose up -d --build
    echo "# A (Go) is blind to the !binary key; B (Ruby) decodes it. See docs/CP1.md"
    echo "curl -s -X POST $BASE_URL/debug/parse --data-binary @corpus/tagged.yaml | jq"
    ;;
  cp2)
    # CP2 — policy bypass end-to-end via the oracle.
    docker compose up -d --build
    echo "# submit each corpus item and read the oracle (docs/CP2.md):"
    for f in benign explicit tagged invalid; do echo "== $f =="; submit "$f.yaml"; done
    ;;
  cp3|secure)
    # CP3 — defense: same witness, differential closed (docs/CP3.md).
    docker compose down --remove-orphans >/dev/null 2>&1 || true
    docker compose "${SECURE[@]}" up -d --build
    echo "# tagged.yaml should now be DEFAULT_APPLIED (was PARENT_APPLIED):"
    sleep 6; submit tagged.yaml
    echo "# return to the insecure lab: ./script.sh down && ./script.sh up"
    ;;
  regression)
    # M3 gate: automated insecure/secure differential -> evidence/regression/summary.json
    SUMMARY_TIMESTAMP="$(date +%F)" npm run regression
    ;;
  smoke)
    docker compose config >/dev/null
    node --test tests/
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up          Build/start the insecure stack (validator-a on 127.0.0.1:5010)
  ./script.sh down        Stop/reset the stack
  ./script.sh reset       Full reset: down -v + rebuild + up (detached)
  ./script.sh logs        Follow container logs
  ./script.sh config      Validate Compose syntax
  ./script.sh test        Static contract tests + M3 evidence guard
  ./script.sh cp1         CP1 — observe the parser differential (docs/CP1.md)
  ./script.sh cp2         CP2 — policy bypass via the oracle (docs/CP2.md)
  ./script.sh cp3         CP3 — defense; same witness now harmless (docs/CP3.md)
  ./script.sh secure      alias of cp3
  ./script.sh regression  M3 gate: automated before/after + evidence/regression/summary.json
  ./script.sh smoke       Static checks + compose status

Witness: corpus/tagged.yaml (single-bang !binary key = base64 "parent").
A = Go yaml.v3 (blind), B = Ruby Psych (decodes). See guide.md.
USAGE
    ;;
esac
