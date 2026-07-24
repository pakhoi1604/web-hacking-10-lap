#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

command="${1:-up}"
version="${2:-14.2.6}"

case "$command" in
  up)
    if [[ "$version" != "14.2.6" && "$version" != "14.2.10" ]]; then
      echo "Supported versions: 14.2.6 and 14.2.10" >&2
      exit 64
    fi
    NEXT_VERSION="$version" docker compose up -d --build victim
    ;;
  down)
    docker compose down
    ;;
  reset)
    docker compose down -v && docker compose up -d
    ;;
  logs)
    docker compose logs -f victim
    ;;
  up-secure)
    docker compose -f docker-compose.secure.yml up -d --build defense
    ;;
  down-secure)
    docker compose -f docker-compose.secure.yml down
    ;;
  reset-secure)
    docker compose -f docker-compose.secure.yml down -v && docker compose -f docker-compose.secure.yml up -d --build defense
    ;;
  logs-secure)
    docker compose -f docker-compose.secure.yml logs -f defense
    ;;
  run)
    next_version="$(docker compose exec -T victim node -p 'require("next/package.json").version')"
    runtime_node_version="$(docker compose exec -T victim node -p 'process.version')"
    BASE_URL="${BASE_URL:-http://127.0.0.1:3007}" \
      EVIDENCE_DIR="evidence/${next_version}" \
      NEXT_VERSION="$next_version" \
      RUNTIME_NODE_VERSION="$runtime_node_version" \
      node tests/native-replay.mjs
    ;;
  run-xss)
    next_version="$(docker compose exec -T victim node -p 'require("next/package.json").version')"
    BASE_URL="${BASE_URL:-http://127.0.0.1:3007}" \
      EVIDENCE_DIR="evidence/xss-${next_version}" \
      NEXT_VERSION="$next_version" \
      node tests/stored-xss.mjs
    ;;
  check)
    docker compose config >/dev/null
    node --test tests/*.test.mjs
    ;;
  *)
    echo "Usage: $0 {up [14.2.6|14.2.10]|down|reset|logs|up-secure|down-secure|reset-secure|logs-secure|run|run-xss|check}" >&2
    exit 64
    ;;
esac
