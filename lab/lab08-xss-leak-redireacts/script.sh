#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

case "${1:-help}" in
  up)
    docker compose up --build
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
  smoke)
    docker compose config >/dev/null
    npm test
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up             Build/start the fixture
  ./script.sh down           Stop/reset the fixture
  ./script.sh config         Validate Compose syntax
  ./script.sh test           Run static/contract tests
  ./script.sh smoke          Run static checks and show Compose status
USAGE
    ;;
esac
