#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "Running Lab06 local unit tests"
node --test tests/*.test.js

echo ""
echo "To run the Docker checkpoint flow:"
echo "  docker compose up --build"
echo "  ./tests/test_checkpoints.sh"
echo ""
echo "To run the browser-runner oracle checks:"
echo "  docker compose --profile test run --rm browser-runner"
echo ""
echo "To run CP3 secure-mode regression checks:"
echo "  docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build"
echo "  ./tests/test_secure.sh"
