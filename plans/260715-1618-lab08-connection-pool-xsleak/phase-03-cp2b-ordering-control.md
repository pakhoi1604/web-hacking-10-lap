---
phase: 3
title: "CP2b ordering control"
status: pending
priority: P1
dependencies: [2]
---

# Phase 3: CP2b ordering control

## Overview

This historical HTTPS phase is superseded as the CP2b primary gate by the
direct-HTTP Chromium 140 plan at
`plans/260720-0900-lab08-paper-140-http-reproduction/`. The existing Chromium
136 HTTPS/proxy smoke is inconclusive: its `aaa`/`zzz` direction was inverted
and it did not validate equal-priority co-stall. Do not interpret it as a
lexical-ordering failure.

## Requirements

- The source-faithful primary comparator and candidate must be HTTP :80 iframe
  navigations. HTTPS :443 is historical Lab08 topology only.
- Candidate hostnames must isolate hostname as the only deliberate ordering
  variable: equal scheme, port, response behavior, and priority class.
- Timing direction and threshold are calibrated from known controls, then
  locked before blinded trials.

## Architecture

For each control trial, fill the pool to `L - 1`, hold the final controllable
slot, release/re-block it in the original sequence, then race:

```text
known-before.pool.attacker.test  vs  ajj.pool.attacker.test
known-after.pool.attacker.test   vs  ajj.pool.attacker.test
```

Use a second `000.pool.attacker.test/clock` iframe with fixed server delay to
turn the winner into an early/late separator duration. The actual role path is
not invoked.

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/pool-server/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/attacker/server.js`
- Create: `lab/lab08-xss-leak-redireacts/browser-runner/pool-ordering-audit.js`
- Create: `lab/lab08-xss-leak-redireacts/browser-runner/pool-statistics.js`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/runner.js`
- Create: `lab/lab08-xss-leak-redireacts/tests/pool-ordering.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`

## Implementation Steps

1. Add known-before/known-after virtual hosts and verify their lexical ordering
   in a pure function with tests.
2. Implement a reusable trial state machine: allocate holds → reserve final
   slot → release/re-block → start candidate iframe → release/re-block → start
   clock iframe → release/re-block → await separator → always abort/cleanup.
3. Keep the named victim popup out of this phase. Use synthetic attacker
   candidate requests with the same navigation priority as the separator.
4. Collect at least the configured control sample count per ordering direction.
   Calculate median, IQR, timeout rate, and a threshold/direction from these
   controls only; serialize the calibration decision.
5. Fail closed on overlap beyond the pre-defined limit, wrong timing direction,
   capacity regression, or uncleaned blockers.
6. Add tests that assert iframes—not `fetch()`—perform comparisons and that
   neither victim nor observer routes appear in CP2b attacker code.

## Success Criteria

- [ ] Before/after controls yield separated timing distributions with a
  pre-registered threshold and acceptable timeout rate.
- [ ] The chosen threshold/direction is written before CP2c begins.
- [ ] A timing miss without equal-priority co-stall validation is recorded as a
  `choreography-miss`, not `ordering-control-failed`.

## Risk Assessment

Headless/headed and noVNC scheduling jitter can dominate the gap. Test the
same browser launch profile intended for students and report both modes rather
than silently selecting the better one.
