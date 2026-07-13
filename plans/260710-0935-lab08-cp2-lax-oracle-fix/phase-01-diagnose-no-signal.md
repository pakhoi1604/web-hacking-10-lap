---
phase: 1
title: "Diagnose Current No-Signal Path"
status: completed
priority: P1
dependencies: []
---

# Phase 1: Diagnose Current No-Signal Path

## Overview

Identify why every CP2 probe returns `csp-violation-before-navigation`. This phase must separate attacker-visible raw data from validation-only ground truth.

## Requirements

- Functional: produce a validation record explaining whether current failure is session, mode, redirect topology, CSP behavior, or probe lifecycle.
- Functional: validate the effective CSP policy sent on `/probe-nav.html`.
- Functional: validate that the initial victim origin is allowed by `form-action`.
- Functional: validate candidate target construction for each probe.
- Functional: correlate actual probe request using `run_id`, `sample_id`, and `probe_id`.
- Functional: confirm whether the actual cross-site navigation to victim carried the expected session cookie.
- Non-functional: do not expose validation-only data in student attacker UI.

## Architecture

Use browser-runner as validation harness:

```text
runner prepares victim session
runner opens attacker page
attacker records raw probe rows only
runner separately records effective CSP, candidate target, cookie presence, and victim redirect ground truth
summary classifies all-present as no-signal
```

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/navigation-audit.js`
- Modify: `context/research/job018/validate.md`

## Implementation Steps

1. Add validation-only capture of prepared state, expected target, actual victim redirect target, and CP2 raw row.
2. Capture effective CSP policy from `/probe-nav.html` response and parse:
   - `form-action` sources;
   - `report-uri`;
   - candidate target hostname/origin.
3. Validate initial victim origin:
   - `https://victim.lab08.test` must be explicitly allowed;
   - the exact submitted form action must match the allowed victim origin.
4. Validate candidate target construction:
   - `probe-a -> https://guest.lab08.test`;
   - `probe-b -> https://user.lab08.test`;
   - `probe-c -> https://admin.lab08.test`;
   - `probe-d -> https://landing.lab08.test`.
5. Correlate actual probe request and victim redirect by `run_id`, `sample_id`, `probe_id`, and `requestId`.
6. Confirm cookie on actual cross-site navigation using validation-only victim-side evidence:
   - cookie present or absent;
   - matched session role;
   - `Sec-Fetch-Site`, `Sec-Fetch-Mode`, and `Sec-Fetch-Dest`.
7. Add diagnostic categories:
   - `all-probes-present`
   - `all-probes-missing`
   - `ambiguous-mixed-signal`
   - `single-probe-signal`
   - `wrong-probe-signal`
8. Fail immediately when all rows for a state/probe matrix are identical.
9. Write diagnostics to `results/navigation-audit/validation/`.
10. Record the latest validated conclusion in `context/research/job018/validate.md`.

## Success Criteria

- [x] Current manual output would be classified as `all-probes-present`.
- [x] Summary explicitly says `FAIL: no-signal`.
- [x] Validation-only ground truth is not copied into attacker-observed JSON.
- [x] Effective CSP policy, initial victim allow check, candidate construction, request correlation, and cookie presence are all recorded in validation diagnostics. Runtime result: no correlated victim request was observed, so cookie presence is recorded as not reached.

## Outcome

The 2026-07-10 insecure runtime run classified guest, user, and admin as
`all-probes-present`. Chromium blocked the initial victim form target before a
victim redirect event was observed, so the navigation oracle produced no usable
role signal.

## Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Validation code accidentally becomes attacker evidence | High | Keep output under `validation/` and document boundary |
| Diagnosis overfits current run | Medium | Require 10+ samples per role |
