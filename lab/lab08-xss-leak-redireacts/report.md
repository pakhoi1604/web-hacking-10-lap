# Lab08 Report Template

## CP1 Redirect Topology

- Account tested:
- Observed `Location` origin:
- Evidence captured:
- Explanation:

## CP2 Feasibility Failure Record

- Job019 CSP `form-action` popup finding: rejected as an oracle; retain only
  as a negative-control observation.
- CP2a command: `RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner`
- Bounded calibration: 16--320 blockers, step 16, three samples per count,
  350 ms stall window.
- Decision: `capacity-calibration-failed`
- Result summary: `results/pool-calibration/summary.md`
- Result JSON: `results/pool-calibration/result.json`
- CP2 conclusion: no working exploit or role inference is taught; CP2b and
  CP2c remain unimplemented.

## Validation / Not Attacker-Visible

- Validation data checked after the failed calibration:
- Why this cannot be used to manufacture a CP2 oracle:

## CP3 Secure Collapse Comparison

- Insecure-mode redirect target:
- Secure-mode redirect target:
- Evidence that secure mode collapses to `https://landing.lab08.test/`:
- Explanation of why the core fix is removing secret-dependent redirect
  topology:

## Status

- CP1 status: supported; record the state-dependent redirect topology.
- CP2 status: not supported as a working oracle or role-inference exercise.
- CP3 status: supported; record collapse to the common landing target.
