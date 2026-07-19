---
phase: 1
title: "Instrumented capacity calibration"
status: pending
priority: P1
dependencies: []
---

# Phase 1: Instrumented capacity calibration

## Overview

Make a 4096-hold calibration observable enough to tell “browser pool not
exhausted” from “holds were never concurrently established.” The only exposed
measurement stays the attacker-owned iframe separator timing; lifecycle
evidence is stored separately as validation-only data.

## Requirements

- Register the exact geometric schedule before execution:
  `128,256,512,1024,2048,4096`, three serial samples per count. Do not add
  adaptive counts or expand the upper bound during the run.
- Raise the pool service's configurable hold ceiling to 4096 for this mode;
  preserve a conservative default for normal lab usage. A server-side 429,
  acquisition timeout, or lease expiry makes that sample inconclusive.
- Record a trial-scoped snapshot at allocation-ready, separator-start,
  pre-release, and post-cleanup: attempted, accepted, active peak, rejected,
  opened/closed, expiry, and cleanup counts. Keep snapshots outside
  attacker-observed result files.
- Preflight Docker resource limits and `nofile` capacity for browser-runner,
  proxy, and pool-server. Use explicit memory/CPU caps and a single runner;
  fail before allocation when the host cannot meet the declared limits.

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/attacker/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/pool-calibration.js`
- Modify: `lab/lab08-xss-leak-redireacts/pool-server/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/docker-compose.yml`
- Modify: `lab/lab08-xss-leak-redireacts/tests/pool-calibration.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`

## Implementation Steps

1. Replace the linear `16..320` default schedule with a validated explicit
   count list/environment contract whose maximum cannot exceed 4096. Reject
   malformed, duplicate, decreasing, or over-limit values before launching a
   browser.
2. Split the attacker trial lifecycle into allocation, separator start,
   release, and cleanup checkpoints so the runner can request server snapshots
   without exposing them to attacker JavaScript. Require the expected active
   hold count before classifying a separator result.
3. Extend `pool-server` counters to be trial-scoped and monotonic, including
   active peak and rejection/expiry reasons. Give each hold a finite lease and
   make abort/connection-close idempotently clean it up.
4. Add Compose configuration for the opt-in 4096 experiment: maximum holds,
   `nofile` limits, bounded memory/CPU, and environment-configured timeouts.
   Keep all services on `lab08_net` and expose no new host ports.
5. Version result schema and write attacker rows, validation snapshots,
   preflight result, decision, and browser metadata to separate files under
   `results/pool-calibration/`. Do not overwrite a prior run; use a run-id
   subdirectory or an explicit archival naming convention.
6. Add unit/static tests for bound validation, schedule generation,
   incomplete-allocation classification, cleanup, result separation, and the
   4096 maximum.

## Success Criteria

- [ ] A trial cannot be called stalled/capacity-bearing unless its
  validation-only acquisition snapshot proves all requested holds active.
- [ ] The runner cannot allocate more than 4096 holds, run samples in
  parallel, or expose validation data to attacker rows.
- [ ] All terminal paths leave zero active holds and preserve the raw result
  needed to audit that claim.
- [ ] Unit/static checks pass before Docker execution.

## Test Commands

```bash
node --test lab/lab08-xss-leak-redireacts/tests/pool-calibration.test.js
node lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js
docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml config
```

## Risks

4096 H1/TLS connections can exhaust local file descriptors, memory, or Docker
bridge capacity before Chromium reaches its own pool limit. Preflight and
hard limits make that result `allocation-incomplete`, not evidence for or
against the XS-Leak; cleanup must run even on timeout.
