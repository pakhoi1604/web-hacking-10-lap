# Lab08 Report Template

## CP1 Redirect Topology

- Account tested:
- Observed `Location` origin:
- Evidence captured:
- Explanation:

## CP2 Evidence Status

- Job019 CSP `form-action` popup finding: rejected as an oracle; retain only
  as a negative-control observation.
- Historical CP2a: 16--320 calibration returned `capacity-calibration-failed`.
- Chromium 149 CP2a: 256 admitted, 512 saturated, and 320/384 mixed;
  record `dynamic-or-inconclusive`, not a fixed capacity.
- Chromium 136 HTTPS/proxy CP2b: inconclusive. `aaa` was fast as expected;
  `zzz` was also fast, but no equal-priority co-stall evidence was captured.
- Primary pending CP2b: `plans/260720-0900-lab08-paper-140-http-reproduction/`
  (Playwright 1.55.1 / Chromium 140.0.7339.186, direct HTTP :80).
- CP2 conclusion: no working exploit or role inference is taught yet; CP2c
  remains blocked pending the source-faithful CP2b gate.

## Validation / Not Attacker-Visible

- Validation data checked after capacity and ordering controls:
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
