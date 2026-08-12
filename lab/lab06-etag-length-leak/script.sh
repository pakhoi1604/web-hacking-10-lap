#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Secure (defense) compose overlay: swaps the web service to the patched defense/ build.
SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)

case "${1:-help}" in
  up)
    docker compose up -d --build
    echo "GUI browser: http://127.0.0.1:3001  (in it, open http://bot.test:1337/)"
    ;;
  down)
    docker compose down --remove-orphans
    ;;
  reset)
    docker compose down -v --remove-orphans && docker compose up -d --build
    echo "GUI browser: http://127.0.0.1:3001  (in it, open http://bot.test:1337/)"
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
    # CP1 — recon: observe the size-dependent ETag / If-None-Match in DevTools.
    docker compose up -d --build dns web browser
    echo "open http://127.0.0.1:3001 -> http://victim.test:3000/  (DevTools > Network)"
    echo "see docs/CP1.md"
    ;;
  cp2)
    # CP2 — cross-site leak: submit the attacker URL to the bot.
    docker compose up -d --build
    echo "open http://127.0.0.1:3001 -> http://bot.test:1337/  and report:"
    echo "  http://attacker.test/?known=FLAG{     (skeleton — fill attacker/public/index.html)"
    echo "  http://attacker.test/solution?known=FLAG{   (reference)"
    echo "watch: docker compose logs -f attacker    (see docs/CP2.md)"
    ;;
  cp3|secure)
    # CP3 — defense: rebuild web from defense/ and re-run the exploit (now harmless).
    docker compose down --remove-orphans >/dev/null 2>&1 || true
    AUTO_REPORT=1 REPORT_COUNT=2 EXPLOIT_PATH=/solution FLAG="${FLAG:-FLAG{a}}" \
      docker compose "${SECURE[@]}" up -d --build dns web attacker bot
    echo "# patched: expect 0 /leak beacons and flag: 'FLAG{}'"
    echo "watch: docker compose ${SECURE[*]} logs -f attacker    (see docs/CP3.md)"
    echo "# return to the insecure lab with: ./script.sh down && ./script.sh up"
    ;;
  regression)
    # M3 gate: one-command before/after differential + evidence/regression/summary.json.
    npm run regression
    ;;
  smoke)
    docker compose config >/dev/null
    npm test
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up          Build/start the full insecure stack (detached)
  ./script.sh down        Stop/reset the stack
  ./script.sh reset       Full reset: down -v + rebuild + up (detached)
  ./script.sh logs        Follow container logs
  ./script.sh config      Validate Compose syntax
  ./script.sh test        Run static contract tests + M3 evidence guard
  ./script.sh cp1         CP1 — recon: ETag/If-None-Match in DevTools (docs/CP1.md)
  ./script.sh cp2         CP2 — cross-site leak via the bot (docs/CP2.md)
  ./script.sh cp3         CP3 — defense; same exploit now harmless (docs/CP3.md)
  ./script.sh secure      alias of cp3
  ./script.sh regression  M3 gate: automated before/after + evidence/regression/summary.json
  ./script.sh smoke       Static checks + compose status

The exploit page at http://attacker.test/ is a student SKELETON (fill
attacker/public/index.html); the reference is http://attacker.test/solution.
USAGE
    ;;
esac
