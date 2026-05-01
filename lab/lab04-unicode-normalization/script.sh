#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "Running Lab04 local unit tests"
node --test tests/*.test.js

echo ""
echo "To run the Docker checkpoint flow:"
echo "  docker compose up --build"
echo "  ./tests/test_checkpoints.sh"
echo ""
echo "To run secure mode:"
echo "  docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build"
echo "  ./tests/test_secure.sh"
