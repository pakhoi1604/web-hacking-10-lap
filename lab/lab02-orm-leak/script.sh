#!/usr/bin/env bash
set -e
CMD=${1:-help}
case "$CMD" in
  up)     docker compose up -d --build ;;
  down)   docker compose down ;;
  reset)  docker compose down -v && docker compose up -d --build ;;
  logs)   docker compose logs -f victim ;;
  test)   cd tests && pytest -v ;;
  shell)  docker exec -it lab02-victim python manage.py shell ;;
  *)
    echo "Usage: ./script.sh [up|down|reset|logs|test|shell]"
    echo "  up      — build & start"
    echo "  down    — stop"
    echo "  reset   — xóa volume + rebuild (dùng khi đổi schema)"
    echo "  logs    — follow victim log"
    echo "  test    — chạy pytest"
    echo "  shell   — Django shell"
    ;;
esac
