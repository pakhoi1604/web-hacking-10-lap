---
phase: 4
title: "CP2c blind inference"
status: pending
priority: P1
dependencies: [3]
---

# Phase 4: CP2c blind inference

## Overview

Connect the validated ordering primitive to the state-dependent redirect. The
first implementation supports only `user` and `admin`; the attacker receives
opaque trial IDs and separator timings, while ground truth remains isolated
until all measurements finish.

## Requirements

- In insecure mode, authenticated `auth.victim.test` redirects exactly once to
  `admin.victim.test` or `app.victim.test`; all other public response
  characteristics are aligned.
- A user click opens one named popup and it remains alive throughout each
  trial; the page later navigates that window. It is a navigation vehicle, not
  evidence and is never auto-closed while pending.
- The classifier reads only attacker-owned separator iframe duration and the
  previously locked CP2b calibration.
- Post-run validation can join observer ground truth, but the attacker UI and
  browser-side CP2 code cannot access it.

## Architecture

```text
user click -> pre-open named popup
pool full -> release/re-block -> popup navigates auth.victim.test
victim redirect pending -> separator iframe races redirect
clock iframe converts scheduler order to duration
attacker stores {blindTrialId, separatorDuration, timeout}
observer joins {blindTrialId, role, redirectHost} only after run completion
```

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/victim/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/redirect-targets/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/redirect-targets/portal-data.js`
- Modify: `lab/lab08-xss-leak-redireacts/attacker/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/observer/server.js`
- Create: `lab/lab08-xss-leak-redireacts/browser-runner/pool-redirect-audit.js`
- Create: `lab/lab08-xss-leak-redireacts/browser-runner/pool-classifier.js`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/runner.js`
- Create: `lab/lab08-xss-leak-redireacts/tests/pool-redirect.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/cp1_http.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/cp2_attacker.test.js`

## Implementation Steps

1. Route the existing victim app as `auth.victim.test`; change its insecure
   target mapping to `app.victim.test`/`admin.victim.test` and secure mapping
   to `portal.victim.test`. Preserve Secure, HttpOnly, Lax session behavior.
2. Keep status, redirect count, body template, cache policy, server delay,
   scheme, and port uniform. Only the insecure `Location` hostname varies.
3. Replace the primary `/cp2` page's CSP probe with a manual-start experiment:
   user activation pre-opens a named popup, controls runs, exposes raw timing
   rows, and never displays role names, candidate hostnames, threshold, or
   inferred answer.
4. Implement the redirect trial with `app`/`admin` separated by
   `ajj.pool.attacker.test`; reuse CP2b state machine and locked calibration.
5. Have observer choose/record an opaque randomized role sequence. Persist raw
   attacker rows separately from validation ground truth; join only in runner
   reports after all trial IDs are complete.
6. Produce `results/pool-redirect-audit/`: raw attacker JSON, calibration
   artifact, validation-only ground truth, metadata, distributions, confusion
   matrix, balanced accuracy, IQR, timeout count, and `no-valid-signal` reason.
7. Enforce a strict result contract: accept only pre-defined accuracy,
   separation, and timeout thresholds; otherwise report failure without
   inferring a role. Add a common-host negative control.
8. Run static boundary tests and the real Docker audit with enough samples;
   inspect all generated artifacts before documenting success.

## Success Criteria

- [ ] Insecure runs produce a valid blinded two-role classification only after
  CP2a/CP2b artifacts pass and their calibration is locked.
- [ ] Attacker evidence is separator iframe duration only; tests reject
  observer, debug, DevTools, Playwright network, victim body/header/cookie,
  and explicit role/target access from attacker code.
- [ ] Failed distributions return a clear no-signal classification.
- [ ] Popup is pre-opened by a user gesture and remains open until safe trial
  cleanup; popup status alone is never classified as evidence.

## Risk Assessment

This phase can accidentally encode state in timing outside the scheduler. Add
tests and manual response comparison so redirect hosts differ only in hostname;
run common-host and randomized-order controls to detect confounding factors.
