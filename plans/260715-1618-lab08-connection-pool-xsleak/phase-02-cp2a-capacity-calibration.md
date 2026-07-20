---
phase: 2
title: "CP2a capacity calibration"
status: completed
priority: P1
dependencies: [1]
---

# Phase 2: CP2a capacity calibration

## Overview

Implement a local pool-origin simulator and measure the effective socket
capacity of the pinned browser/runtime. Do not touch victim role inference in
this phase.

## Requirements

- One unique hostname per blocker, an active long-lived HTTP/1.1 response, and
  cache-busting nonce per trial.
- Determine empirical capacity `L`; never assume 256 or hardcode 255 blockers.
- Record whether `L - 1` blockers plus a controlled slot stalls an independent
  test navigation.
- Attacker-visible output contains only attacker-owned timing. Server request
  accounting is validation-only.

## Architecture

`pool-server` serves virtual hosts behind the existing direct gateway:

```text
s000..sNNN.pool.attacker.test /hold?trial=<id>  -> long active stream
ajj.pool.attacker.test       /separator?nonce=  -> short response
000.pool.attacker.test       /clock?delay=<d>   -> fixed delay response
```

The client uses `fetch(... no-cors, AbortController)` only for blocker
allocation/release. It does not use fetch as the redirect comparator.

## Related Code Files

- Create: `lab/lab08-xss-leak-redireacts/pool-server/Dockerfile`
- Create: `lab/lab08-xss-leak-redireacts/pool-server/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/docker-compose.yml`
- Modify: `lab/lab08-xss-leak-redireacts/infra/nginx.conf`
- Modify: `lab/lab08-xss-leak-redireacts/attacker/server.js`
- Create: `lab/lab08-xss-leak-redireacts/browser-runner/pool-calibration.js`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/runner.js`
- Create: `lab/lab08-xss-leak-redireacts/tests/pool-calibration.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`

## Implementation Steps

1. Build `pool-server` as a bounded, local-only Node HTTP service. Implement
   hold, separator, clock, health, and validation-only request accounting.
2. Ensure responses disable cache, compression, and buffering. Hold requests
   remain active until abort/timeout and clean up all timers/sockets.
3. Add a calibration-only attacker page/runner mode. It probes increasing
   unique blocker counts, measures a controlled iframe navigation, and derives
   `L` from the first stable stalled distribution.
4. Run repeated calibration samples and save raw timing, attempted count,
   hold lifecycle, measured `L`, browser metadata, and failures under
   `results/pool-calibration/`.
5. Define a pre-registered rule for accepting `L` (for example a repeated
   stall transition with an interquartile spread limit), rather than selecting
   it after role observations.
6. Test endpoint headers, hostname generation, cleanup, result schema, and
   a `capacity-calibration-failed` terminal outcome.

## Success Criteria

- [ ] The runner produces an empirical `L` and proves that `L - 1` active
  blockers plus one held slot can stall a distinct navigation.
- [ ] Calibration fails explicitly if capacity is unstable, holds leak, or the
  test navigation does not stall.
- [ ] Results contain no victim state or redirect hostname.

## Risk Assessment

Connection limits vary with browser build and host resources. Pin image digest,
record CPU/memory availability, use a bounded max blocker count, and make an
unstable `L` a stop condition.

## Outcome (2026-07-19)

The initial bounded sweep established only a coarse 256--512 saturation
bracket. A later paced, fresh-process threshold search ran three independent
sessions under the same pinned profile. Although 256 was consistently admitted
and 512 consistently saturated, identical midpoint counts (320 and 384) had
both admitted and saturated outcomes with no server rejection/expiry and with
proxy/FD headroom. The aggregate is therefore `dynamic-or-inconclusive`, not
an empirical integer `L`. This is a completed Chromium 149 negative-control
finding, not a general capacity result. CP2b must instead use the distinct
direct-HTTP Chromium 140 profile in
`plans/260720-0900-lab08-paper-140-http-reproduction/`.
