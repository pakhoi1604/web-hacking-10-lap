# CP2 Feasibility Reasoning Guide

CP2 is a documented feasibility failure, not a role-classification exercise.
Use this guide to explain why the rejected CSP popup behavior and the failed
connection-pool calibration do not support an attacker oracle.

## Record the Failed Prerequisite

Job019 found that CSP `form-action` popup behavior produced an all-violation
negative control, not a redirect-role signal. Job020 then swept 16--320
attacker-owned HTTP/1.1 blockers in steps of 16, with three samples per count
and a 350 ms stall window.

The separator iframe never remained pending before holds were released. Record
the decision as `capacity-calibration-failed`, not as a no-signal role result.
This failure blocks CP2b ordering control and CP2c blind redirect inference.

Reproduce and inspect the bounded record with:

```bash
RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner
```

- `results/pool-calibration/summary.md`
- `results/pool-calibration/result.json`
- `context/research/job020/job020.md`

## Boundaries

Do not use debug endpoints, observer events, server logs, proxy logs, DevTools
Protocol, HAR, Playwright network events, response URLs, response headers,
response bodies, victim DOM, or cookies as CP2 evidence.

## Historical Comparison

The `/cp2-reference` page and fetch audit harness preserve the older
fetch/connect-src comparison. They are historical material only, not a primary
CP2 oracle and not evidence for role inference.
