#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

case "${1:-help}" in
  up)
    docker compose up --build
    ;;
  config)
    docker compose config
    ;;
  test)
    npm test
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up             Build/start currently defined phase services
  ./script.sh config         Validate Compose syntax
  ./script.sh test           Run static/contract tests
USAGE
    ;;
esac
