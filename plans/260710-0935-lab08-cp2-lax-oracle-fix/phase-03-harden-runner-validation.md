---
phase: 3
title: "Harden Runner Validation"
status: completed
priority: P1
dependencies: [1, 2]
---

# Phase 3: Harden Runner Validation

## Overview

Turn browser-runner into the source of truth for whether CP2 is validated. It must reject all-present/all-missing results and only pass on exact role-to-probe mapping.

## Requirements

- Functional: pass only when exactly one probe differs per role and matches expected role mapping.
- Functional: use an explicit deterministic acceptance matrix for insecure and secure modes.
- Functional: validate secure-role distribution equivalence across guest/user/admin.
- Functional: add dedicated classifier unit tests.
- Functional: write exact runtime metadata for browser, Playwright, container, mode, sample count, and classifier version.
- Functional: secure mode must prove topology collapse destroys role-specific oracle or yields only documented landing baseline.
- Non-functional: validation must be reproducible and write metadata.

## Architecture

Validation rule:

```js
if (allPresent || allMissing) fail("no-signal");
if (singleDifferingProbe !== expectedProbe) fail("wrong-signal");
if (popupBlockedRows > 0) fail("popup-blocked");
```

Deterministic acceptance matrix:

```text
insecure:
  guest -> exactly probe-a differs
  user  -> exactly probe-b differs
  admin -> exactly probe-c differs

secure:
  accepted A: all roles have equivalent no-signal distributions
  accepted B: all roles differ only on same landing baseline probe
  rejected: guest/user/admin map to distinct role-specific probes
```

The implementation should compare distributions, not a single row:

```text
for each role:
  for each probe:
    count present/missing/report/popup-blocked
  classify matrix
  require stable mapping across samples
```

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/navigation-audit.js`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/runner.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`

## Implementation Steps

1. Add matrix classifier function with explicit `no-signal` states.
2. Encode deterministic acceptance matrix for insecure and secure modes.
3. Add per-role confidence thresholds based on sample counts, e.g. all rows for expected probe differ from all other probes or clearly exceed a strict ratio.
4. Add secure-role distribution equivalence checks:
   - compare guest/user/admin distributions probe-by-probe;
   - fail if distributions still identify role;
   - record accepted secure shape as `equivalent-no-signal` or `landing-baseline`.
5. Add dedicated classifier unit tests with synthetic rows:
   - all-present;
   - all-missing;
   - correct guest/user/admin;
   - wrong-probe;
   - ambiguous mixed;
   - popup-blocked;
   - secure equivalent distributions;
   - secure role leak.
6. Add secure-mode classifier:
   - accepted: all roles collapse to same landing probe;
   - accepted: all role-specific mapping disappears and is marked no-signal;
   - rejected: guest/user/admin still map to distinct role probes.
7. Write exact runtime metadata:
   - Chromium version;
   - Playwright version;
   - container image;
   - headless/headed;
   - `RUNNER_MODE`, `NAV_MODE`, `SAMPLE_COUNT`;
   - classifier version;
   - timestamp.
8. Write a machine-readable diagnostics file with reason codes.
9. Update static tests to assert all-present is treated as failure.

## Success Criteria

- [x] Navigation audit exits non-zero for all-present output.
- [x] Diagnostics include `classification`, `reason`, `expectedProbe`, `observedProbe`.
- [x] Secure validation cannot accidentally pass a role-specific leak.
- [x] Classifier unit tests cover deterministic pass/fail matrix.
- [x] Runtime metadata is exact enough to reproduce the run.

## Outcome

`navigation-classifier.js` rejects all-present, all-missing, wrong-probe,
ambiguous, and popup-blocked matrices. Insecure runtime validation failed as
`insecure-no-valid-single-probe-mapping`; secure runtime validation passed as
`secure-equivalent-no-signal`.

## Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Validation threshold too strict for real browser noise | Medium | Start strict; loosen only with documented raw evidence |
| Secure mode semantics ambiguous | Medium | Accept only documented collapse/no-signal cases |
