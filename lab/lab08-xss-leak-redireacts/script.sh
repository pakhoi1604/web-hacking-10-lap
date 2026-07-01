#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "Lab08 Phase 1 feasibility spike"
echo ""
echo "Start services:"
echo "  docker compose up --build victim redirect-targets attacker proxy"
echo ""
echo "Run the Chromium measurement harness:"
echo "  docker compose --profile runner run --rm browser-runner"
echo ""
echo "Useful knobs:"
echo "  SAMPLE_COUNT=10 docker compose --profile runner run --rm browser-runner"
echo "  HEADLESS=false docker compose --profile runner run --rm browser-runner"
echo ""
echo "Outputs:"
echo "  results/phase1/raw/attacker-observed/*.json"
echo "  results/phase1/raw/ground-truth/*.json"
echo "  results/phase1/raw/debug-trace/*"
echo "  results/phase1/browser-metadata.json"
echo "  results/phase1/summary.md"
