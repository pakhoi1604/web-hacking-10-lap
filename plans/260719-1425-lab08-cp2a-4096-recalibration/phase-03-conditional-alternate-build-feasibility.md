---
phase: 3
title: "Conditional alternate-build feasibility"
status: pending
priority: P2
dependencies: [2]
---

# Phase 3: Conditional alternate-build feasibility

## Overview

Only if Chromium 149 has no repeatable transition at or below 4096, test one
historically closer Chromium condition with exactly the same CP2a protocol.
The single candidate is Playwright `v1.55.0`'s bundled Chromium 140 line,
selected because it predates the September 2025 public PoC while remaining
available as a containerised, reproducible test condition. Resolve its image
to an immutable digest before use and record the actual `browser.version()`;
do not rely on the tag as proof of the browser revision.

## Requirements

- Phase 2 must record a complete no-repeatable-transition outcome. Any
  preflight/incomplete/cleanup failure first requires fixing instrumentation,
  not changing browser version.
- Resolve and record exactly one `mcr.microsoft.com/playwright:v1.55.0-noble`
  image digest. Do not test a second tag, channel, host Chrome, browser flag
  set, or unpinned image in this plan.
- Keep all Phase 1 guardrails, the six-count schedule, three serial samples,
  attacker-only surface, and result schema constant. Browser image is the sole
  experimental variable.

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/Dockerfile`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/package.json`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/pool-calibration.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/pool-calibration.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/docker-compose.yml` (only if needed
  to pass the selected immutable image identity into metadata)

## Implementation Steps

1. Verify Phase 2's terminal classification and archive its output path in the
   Phase 3 run note. Stop if it was not a clean no-transition result.
2. Resolve the selected Playwright image tag to one SHA-256 digest. Update the
   runner Dockerfile, runner package's Playwright version, and image metadata
   constant together; the Node package and browser image must remain the same
   Playwright release. Add a static assertion that prevents a floating tag.
   Build and record the actual bundled Chromium version before calibration.
3. Repeat the same bounded command/schedule once, with the same resource
   preflight and no parallelism. Compare only registered metrics: acquisition
   completeness, active peak, stall rate, median separator latency, cleanup,
   and version metadata.
4. Classify with the Phase 2 rule. If it passes, record it as a
   build-specific CP2a feasibility result requiring a separate review before
   any CP2b proposal. If it fails, write terminal non-reproduction evidence;
   do not try another version or lift 4096.

## Success Criteria

- [ ] Exactly one alternate browser image is immutable-pinned and its actual
  Chromium version is captured in result metadata.
- [ ] The alternate build is compared under identical local limits and the
  result does not contain victim/role/observer data.
- [ ] A second no-transition result closes this plan as non-reproduction; a
  positive result remains CP2a-only and starts no further implementation.

## Test Commands

```bash
cd lab/lab08-xss-leak-redireacts
docker compose --profile runner build browser-runner
MAX_ACTIVE_HOLDS=4096 POOL_COUNTS=128,256,512,1024,2048,4096 POOL_CALIBRATION_SAMPLES=3 RUNNER_MODE=pool-calibration docker compose --profile runner run --rm browser-runner
node --test tests/pool-calibration.test.js tests/lab08_static.test.js
```

## Risks

An image tag is not immutable and a different version can change far more than
pool behaviour. Pinning its digest, retaining the current-image artifact, and
changing no other launch condition make any difference evidence to review, not
proof that one browser is “vulnerable.”
