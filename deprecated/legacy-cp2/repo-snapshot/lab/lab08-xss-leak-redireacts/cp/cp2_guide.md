# CP2 Feasibility Reasoning Guide

CP2 is not yet a role-classification exercise. Use this guide to distinguish
historical negative evidence from an evidence-backed browser non-reproduction.

## Record the Failed Prerequisite

Job019 found that CSP `form-action` popup behavior produced an all-violation
negative control, not a redirect-role signal. Job020 then swept 16--320
attacker-owned HTTP/1.1 blockers in steps of 16, with three samples per count
and a 350 ms stall window.

The separator iframe never remained pending before holds were released. Record
that bounded result as `capacity-calibration-failed`, not as a no-signal role
result. A later Chromium 149 search instead found 256 admitted, 512 saturated,
and mixed 320/384 outcomes: `dynamic-or-inconclusive`, not a usable fixed
capacity.

The Chromium 136 HTTPS/reverse-proxy smoke is also inconclusive. Its old
control direction was inverted: for `aaa < admin < ajj < app < zzz`, `aaa`
must make the `ajj` comparator fast and `zzz` must make it slow. Because the
smoke lacked validation that redirect and comparator co-stalled at equal
priority, its fast `zzz` arm is a choreography miss—not lexical-ordering
failure. CP2b now awaits the direct HTTP `paper-140-http` profile on Playwright
1.55.1 / Chromium 140.0.7339.186. CP2c stays blocked pending that gate.

Reproduce and inspect the bounded record with:

```bash
RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner
```

- `results/pool-calibration/summary.md`
- `results/pool-calibration/result.json`
- `context/research/job020/job020.md`
- `plans/260720-0900-lab08-paper-140-http-reproduction/plan.md`

## Boundaries

Do not use debug endpoints, observer events, server logs, proxy logs, DevTools
Protocol, HAR, Playwright network events, response URLs, response headers,
response bodies, victim DOM, or cookies as CP2 evidence.

## Historical Comparison

The `/cp2-reference` page and fetch audit harness preserve the older
fetch/connect-src comparison. They are historical material only, not a primary
CP2 oracle and not evidence for role inference.
