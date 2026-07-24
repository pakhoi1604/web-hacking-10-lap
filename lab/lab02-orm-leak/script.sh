#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

VENV="tests/.venv"
PY="$VENV/bin/python"
PYTEST="$VENV/bin/pytest"

# Bootstrap the pinned test-layer venv once (host has no pytest/httpx by default).
# Gate on the pytest entrypoint, not just python, so a venv left half-built by a
# failed pip install (e.g. offline) is repaired on the next run.
ensure_venv() {
  if [[ ! -x "$PYTEST" ]]; then
    echo "[script] (re)installing tests/.venv from tests/requirements.txt ..."
    python3 -m venv "$VENV"
    "$VENV/bin/pip" install -q -r tests/requirements.txt
  fi
}

# Poll the host-published entrypoint until /api/health/ answers.
wait_for() {
  url="$1"
  for _ in $(seq 1 45); do
    if "$PY" -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('${url}').status==200 else 1)" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "target did not become healthy within the wait window: ${url}" >&2
  exit 1
}

command="${1:-help}"

case "$command" in
  # ── Insecure victim (docker-compose.yml, host 127.0.0.1:5002) ──────────────
  up)     docker compose up -d --build ;;
  down)   docker compose down ;;
  reset)  docker compose down -v && docker compose up -d --build ;;
  logs)   docker compose logs -f victim ;;

  # ── Secure defense (docker-compose.secure.yml, host 127.0.0.1:5003) ────────
  up-secure)    docker compose -f docker-compose.secure.yml up -d --build ;;
  down-secure)  docker compose -f docker-compose.secure.yml down ;;
  reset-secure) docker compose -f docker-compose.secure.yml down -v && docker compose -f docker-compose.secure.yml up -d --build ;;
  logs-secure)  docker compose -f docker-compose.secure.yml logs -f defense ;;

  # ── ORM-leak oracle against a running target ───────────────────────────────
  run)
    ensure_venv
    wait_for "http://127.0.0.1:5002/api/health/"
    BASE_URL="${BASE_URL:-http://127.0.0.1:5002}" TARGET=insecure \
      EVIDENCE_DIR="evidence/insecure" "$PY" tests/orm_oracle.py
    ;;
  run-secure)
    ensure_venv
    wait_for "http://127.0.0.1:5003/api/health/"
    BASE_URL="${BASE_URL:-http://127.0.0.1:5003}" TARGET=secure \
      EVIDENCE_DIR="evidence/secure" "$PY" tests/orm_oracle.py
    ;;

  # ── One-command M3 differential gate ───────────────────────────────────────
  regress)
    ensure_venv
    "$PYTEST" tests/test_regression.py -m integration -s
    ;;

  # ── Static + unit checks (no long-lived containers) ────────────────────────
  test|check)
    ensure_venv
    docker compose config >/dev/null
    docker compose -f docker-compose.secure.yml config >/dev/null
    "$PYTEST" -m "not integration"
    ;;

  # ── Django shell into the running victim ───────────────────────────────────
  shell)  docker exec -it lab02-victim python manage.py shell ;;

  *)
    echo "Usage: ./script.sh {up|down|reset|logs|up-secure|down-secure|reset-secure|logs-secure|run|run-secure|regress|check|shell}" >&2
    exit 64
    ;;
esac
