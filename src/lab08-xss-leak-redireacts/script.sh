#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Secure (defense) compose overlay: swaps the victim to the patched defense/ build.
SECURE=(-f docker-compose.yml -f docker-compose.secure.yml)
GUI_URL='http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote'

print_gui_url() {
  printf 'GUI: %s\n' "$GUI_URL"
}

case "${1:-help}" in
  up)
    docker compose up -d --build
    print_gui_url
    ;;
  down)
    docker compose down --remove-orphans
    ;;
  reset)
    docker compose down -v --remove-orphans && docker compose up -d --build
    print_gui_url
    ;;
  secure)
    docker compose down --remove-orphans >/dev/null 2>&1 || true
    docker compose "${SECURE[@]}" up -d --build
    print_gui_url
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
  smoke)
    docker compose config >/dev/null
    npm test
    docker compose ps
    ;;
  *)
    cat <<'USAGE'
Usage:
  ./script.sh up             Build/start the fixture (detached)
  ./script.sh down           Stop/reset the fixture
  ./script.sh reset          Full reset: down -v + rebuild + up (detached)
  ./script.sh secure         Bring up the patched defense build
  ./script.sh config         Validate Compose syntax
  ./script.sh logs           Follow container logs
  ./script.sh test           Run static/contract tests
  ./script.sh smoke          Run static checks and show Compose status

GUI:
  http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
USAGE
    ;;
esac
