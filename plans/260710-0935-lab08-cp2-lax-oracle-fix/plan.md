---
title: "Lab08 CP2 SameSite Lax Oracle Fix"
description: "Fix Lab08 CP2 so SameSite=Lax navigation measurements either produce a validated one-probe redirect signal or explicitly fail as no-signal."
status: completed
priority: P1
issue: null
branch: unknown
tags: [bugfix, security, lab08, xs-leak]
blockedBy: []
blocks: []
created: 2026-07-10
---

# Lab08 CP2 SameSite Lax Oracle Fix

## Overview

Lab08 CP2 currently records all probes as CSP violations. That output has no useful entropy and cannot infer redirect state. This plan fixes the lab by keeping `SameSite=Lax` as primary, validating the documented Chromium `form-action` navigation oracle, and explicitly marking no-signal runs as failures.

## Context

Research source:

- [Lab08 SameSite=Lax Redirect Oracle Research](../reports/260710-0927-lab08-lax-redirect-oracle-research.md)

Existing overlapping plan:

- [Legacy CP2 Navigation Oracle Fix](../lab08-cp2-navigation-oracle-fix.md)

The legacy plan already implemented popup/report collection. This plan addresses the newer failure mode: all probes are consistently `present`, so CP2 still cannot infer anything.

## Problem Statement

Observed output:

```text
probe-a -> present csp-violation-before-navigation
probe-b -> present csp-violation-before-navigation
probe-c -> present csp-violation-before-navigation
probe-d -> present csp-violation-before-navigation
```

Expected validated shape for `user`:

```text
probe-a -> violation
probe-b -> differs from the others
probe-c -> violation
probe-d -> violation
```

The exact sign may be `missing` or another validated outcome, but exactly one probe must differ and map to the role.

## Scope Challenge

- Existing code: attacker UI already has popup probes, `report-uri`, report polling, browser-runner navigation audit, and pinned Docker Chromium.
- Minimum changes: add no-signal classification, validate session/topology preconditions, adjust probe/runner semantics, update tests/docs.
- Complexity: expected 5-7 files touched, no new service, no new public port, no switch to `SameSite=None`.
- Selected scope: hold scope. Fix the current Lax primary path first; keep fallback as documented only.

## Design Decision

Primary remains:

```text
SameSite=Lax
+ top-level GET form navigation
+ Chromium-pinned CSP form-action redirect oracle
+ strict acceptance gate
```

Fallback remains optional only:

```text
SameSite=None; Secure + fetch/connect-src comparison
```

Do not ship role inference unless runtime validation proves exactly one stable distinguishing probe per role.

## Phases

| Phase | Name | Status | File |
|---|---|---|---|
| 1 | Diagnose Current No-Signal Path | completed | [phase-01-diagnose-no-signal.md](./phase-01-diagnose-no-signal.md) |
| 2 | Fix Probe Semantics And Preconditions | completed | [phase-02-fix-probe-semantics.md](./phase-02-fix-probe-semantics.md) |
| 3 | Harden Runner Validation | completed | [phase-03-harden-runner-validation.md](./phase-03-harden-runner-validation.md) |
| 4 | Update Docs Tests And Validation Records | completed | [phase-04-docs-tests-validation.md](./phase-04-docs-tests-validation.md) |

## Outcome

Completed on 2026-07-10. The SameSite=Lax `form-action` navigation oracle was
not validated in pinned Chromium 149. Insecure runtime validation produced
`all-probes-present` for guest/user/admin and failed with
`insecure-no-valid-single-probe-mapping`. Secure runtime validation passed only
as `secure-equivalent-no-signal`, proving no role-specific oracle in secure
mode. CP2 docs now mark the primary navigation oracle as a failed realistic
oracle investigation and keep fetch/connect-src as optional comparison only.

## Affected Files

- `lab/lab08-xss-leak-redireacts/attacker/server.js`
- `lab/lab08-xss-leak-redireacts/browser-runner/navigation-audit.js`
- `lab/lab08-xss-leak-redireacts/victim/server.js`
- `lab/lab08-xss-leak-redireacts/tests/cp2_attacker.test.js`
- `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`
- `lab/lab08-xss-leak-redireacts/docs/CP2.md`
- `lab/lab08-xss-leak-redireacts/guide.md`
- `lab/lab08-xss-leak-redireacts/setup-lap-env.md`
- `context/research/job018/validate.md`

## Acceptance Criteria

- [x] Manual all-present output is classified as `no-signal`, not treated as valid CP2 evidence.
- [x] Browser-runner fails on all-present and all-missing probe sets.
- [x] Browser-runner records session/topology ground truth separately from attacker-observed rows.
- [x] Browser-runner validates effective CSP policy, initial victim origin allowance, candidate target construction, and actual request correlation by `run_id/sample_id/probe_id`.
- [x] Browser-runner records whether the actual cross-site navigation carries the expected `SameSite=Lax` session cookie using validation-only evidence; runtime result was no correlated victim request, so cookie carriage was not reached.
- [x] If Chromium validates the `form-action` redirect oracle, guest/user/admin each map to exactly one expected probe.
- [x] If Chromium does not validate the oracle, docs mark CP2 primary as a failed realistic oracle investigation and keep `fetch/connect-src` as optional comparison only.
- [x] Student attacker UI still records raw observations only and does not show target role, confidence, answer, observer logs, or DevTools-derived data.
- [x] Primary mode keeps `SameSite=Lax; Secure; HttpOnly`.
- [x] CP3 remains redirect topology collapse.

## Commands

Static/unit validation:

```bash
node --test lab/lab08-xss-leak-redireacts/tests/*.test.js
docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml config --quiet
```

Runtime validation:

```bash
docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml up --build victim redirect-targets attacker observer proxy browser
RUNNER_MODE=navigation-audit SAMPLE_COUNT=30 docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml --profile runner run --rm browser-runner
```

Secure validation:

```bash
NAV_MODE=secure RUNNER_MODE=navigation-audit SAMPLE_COUNT=30 docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml --profile runner run --rm browser-runner
```

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Chromium 149 no longer reports redirected form target in useful way | High | Mark primary as not validated; keep optional fetch comparison |
| Session cookie not sent in probe context | High | Add explicit runner precondition and ground-truth validation |
| Probe closes popup before final signal | Medium | Delay close until report polling or mark event-only rows separately |
| Docs overclaim successful inference | High | Update CP2 docs to state no-signal failure mode |
| Runtime Docker unavailable to Codex | Medium | Keep exact commands and require user-host validation |

## Out Of Scope

- No Internet deployment.
- No real domains.
- No real cloud/provider endpoints.
- No switch of primary mode to `SameSite=None`.
- No role inference in student UI.
- No use of observer/proxy/DevTools/Playwright network data as attacker evidence.
- No connection-pool oracle as primary in this fix.

## Open Questions

- Does pinned Chromium 149 still implement the `form-action` redirected target behavior documented by XS-Leaks Wiki?
- Is current all-present output caused by missing session, collapsed victim mode, CSP reporting initial action, or probe timing?
- Should secure mode expectation be `probe-d differs` or total no-signal? The plan accepts either if documented and stable.
