---
phase: 2
title: "Run and classify Chromium 149"
status: pending
priority: P1
dependencies: [1]
---

# Phase 2: Run and classify Chromium 149

## Overview

Run the registered 128--4096 calibration once against the existing pinned
Playwright image (Chromium `149.0.7827.55`) and classify the result strictly.
This phase characterises only attacker-controlled holds and separator timing;
it does not run the original redirect choreography or involve victim state.

## Requirements

- Record image digest, Playwright version, Chromium version, headless setting,
  CPU/memory limits, `nofile` settings, timestamp, and count schedule.
- Start only the local compose dependencies; do not use a host browser, public
  DNS, public network endpoint, real credential, or more than one runner.
- Preserve prior calibration artifacts and produce a self-contained run
  directory with attacker and validation-only evidence separated.

## Implementation Steps

1. Run preflight. If declared CPU/memory/file-descriptor limits are unavailable
   or stale Lab08 holds exist, record `preflight-failed`, clean up only the
   identified Lab08 experiment resources through their normal lifecycle, and
   stop; do not lower safeguards to force a run.
2. Execute three serial samples at each registered count with
   `MAX_ACTIVE_HOLDS=4096`, finite hold leases, and no adaptive retry. Use the
   same pinned runner digest as the failed 16--320 result.
3. Validate every sample's acquisition and cleanup snapshots before applying
   the registered transition rule. Classify each terminal outcome as
   `stable-capacity-transition`, `capacity-calibration-failed`,
   `allocation-incomplete`, `capacity-transition-not-clean`,
   `controlled-slot-verification-failed`, or `hold-cleanup-failed`.
4. If a candidate transition appears, execute exactly three controlled-slot
   validation trials at that count. Do not add synthetic victim navigation,
   release/re-block choreography, CP2b, or CP2c.
5. Write a concise result note that states whether Phase 3 is authorised:
   only a no-repeatable-transition result at or below 4096 authorises it.

## Success Criteria

- [ ] The result proves the actual peak active hold count for every classified
  sample and zero active holds after every trial.
- [ ] A positive result meets every plan-level acceptance condition; all other
  results remain failure/inconclusive without reinterpretation.
- [ ] A no-transition result at 4096 is documented with complete metadata and
  triggers, but does not guarantee, Phase 3.

## Test Commands

```bash
cd lab/lab08-xss-leak-redireacts
MAX_ACTIVE_HOLDS=4096 POOL_COUNTS=128,256,512,1024,2048,4096 POOL_CALIBRATION_SAMPLES=3 RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner
node --test tests/pool-calibration.test.js tests/lab08_static.test.js
```

## Risks

The current browser may open a different connection class or a non-shared pool;
that is a valid non-reproduction. Long setup time at 4096 must never be
mislabelled as a separator stall, so acquisition and separator timings stay
separate and pre-registered.
