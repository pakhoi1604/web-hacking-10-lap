#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

BASE=(-f docker-compose.yml)
SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)
PROJECT=(-p lab00-template)
VENV="tests/.venv"
PY="$VENV/bin/python"
PYTEST="$VENV/bin/pytest"

ensure_venv() {
  if [[ ! -x "$PYTEST" ]]; then
    python3 -m venv "$VENV"
    "$VENV/bin/pip" install -q -r tests/requirements.txt
  fi
}

trim_whitespace() {
  local value="$1"
  value="${value#"${value%%[![:space:]]*}"}"
  value="${value%"${value##*[![:space:]]}"}"
  printf '%s' "$value"
}

validate_lab_config() {
  local lab_id="lab00-template"
  local lab_port="8080"
  local line key value

  if [[ -f .env ]]; then
    while IFS= read -r line || [[ -n "$line" ]]; do
      line="$(trim_whitespace "$line")"
      [[ -z "$line" || "$line" == \#* ]] && continue
      if [[ "$line" != *=* ]]; then
        echo "error: invalid .env assignment" >&2
        return 64
      fi

      key="$(trim_whitespace "${line%%=*}")"
      value="$(trim_whitespace "${line#*=}")"
      if [[ ${#value} -ge 2 ]] &&
         [[ ( "${value:0:1}" == '"' && "${value: -1}" == '"' ) ||
            ( "${value:0:1}" == "'" && "${value: -1}" == "'" ) ]]; then
        value="${value:1}"
        value="${value%?}"
      fi

      case "$key" in
        LAB_ID) lab_id="$value" ;;
        LAB_PORT) lab_port="$value" ;;
      esac
    done < .env
  fi

  [[ ${LAB_ID+x} ]] && lab_id="$LAB_ID"
  [[ ${LAB_PORT+x} ]] && lab_port="$LAB_PORT"

  if [[ ! "$lab_id" =~ ^[a-z0-9][a-z0-9_-]{0,62}$ ]]; then
    echo "error: LAB_ID must match ^[a-z0-9][a-z0-9_-]{0,62}$" >&2
    return 64
  fi
  if [[ ! "$lab_port" =~ ^[0-9]{1,5}$ ]] ||
     (( 10#$lab_port < 1024 || 10#$lab_port > 65535 )); then
    echo "error: LAB_PORT must be an integer between 1024 and 65535" >&2
    return 64
  fi

  PROJECT=(-p "$lab_id")
}

COMMAND="${1:-help}"
case "$COMMAND" in
  up|down|reset|logs|config|secure|test|regression)
    validate_lab_config
    ;;
esac

case "$COMMAND" in
  up)
    docker compose "${PROJECT[@]}" "${BASE[@]}" up -d --build
    ;;
  down)
    docker compose "${PROJECT[@]}" "${BASE[@]}" down --remove-orphans
    ;;
  reset)
    docker compose "${PROJECT[@]}" "${BASE[@]}" down -v --remove-orphans
    docker compose "${PROJECT[@]}" "${BASE[@]}" up -d --build
    ;;
  logs)
    docker compose "${PROJECT[@]}" "${BASE[@]}" logs -f
    ;;
  config)
    docker compose "${PROJECT[@]}" "${BASE[@]}" config >/dev/null
    docker compose "${PROJECT[@]}" "${SECURE[@]}" config >/dev/null
    echo "compose OK (insecure + secure overlay)"
    ;;
  secure)
    docker compose "${PROJECT[@]}" "${BASE[@]}" down --remove-orphans >/dev/null 2>&1 || true
    docker compose "${PROJECT[@]}" "${SECURE[@]}" up -d --build
    ;;
  test)
    ensure_venv
    docker compose "${PROJECT[@]}" "${BASE[@]}" config >/dev/null
    docker compose "${PROJECT[@]}" "${SECURE[@]}" config >/dev/null
    "$PY" -m pytest tests/ -v -m "not integration"
    ;;
  regression)
    ensure_venv
    "$PY" runner/run.py
    ;;
  *)
    cat <<'USAGE'
Usage: ./script.sh {up|down|reset|logs|config|secure|test|regression}

Lifecycle commands form the reusable contract. Add CP/attack commands only for
the selected technique. The default secure strategy is a Compose overlay.
USAGE
    [[ "$COMMAND" == "help" ]] || exit 64
    ;;
esac
