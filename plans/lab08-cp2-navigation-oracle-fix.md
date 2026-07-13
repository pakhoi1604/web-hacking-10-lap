# Lab08 CP2 Navigation Oracle Fix Plan

**Date**: 2026-07-08  
**Type**: Bug Fix  
**Priority**: High  
**Status**: Implemented (pending Docker runtime validation)  
**Context Tokens**: Lab08 CP2 primary mode currently claims a SameSite=Lax-friendly popup/form navigation oracle. Manual CP2 output shows mostly `missing timeout-or-navigated` rows and scattered CSP violations. That does not satisfy the validation gate requiring exactly one stable no-violation probe per victim role.

## Executive Summary

The current CP2 navigation oracle is not validated. It uses a popup page with
CSP `form-action` and reports `securitypolicyviolation` events back to the
attacker page, but the measured output is unstable and mostly timeouts. Fix the
measurement path so it records reliable raw browser-observable rows, or mark
the oracle as not validated if Chromium still cannot produce a stable signal.

## Issue Analysis

### Symptoms

- [ ] Manual CP2 run with 10 samples produced mostly `missing timeout-or-navigated`.
- [ ] CSP violations appeared only sporadically, not as a stable per-role pattern.
- [ ] Violation rows reported `blockedURI` as `https://victim.lab08.test/?`, which indicates the current signal is tied to the initial form action rather than reliably identifying the final redirected target.
- [ ] Static/unit tests pass, but they only verify code shape and documentation, not the real browser oracle.

### Expected Signal

For insecure mode:

```text
guest -> probe-a missing; probe-b/probe-c/probe-d present
user  -> probe-b missing; probe-a/probe-c/probe-d present
admin -> probe-c missing; probe-a/probe-b/probe-d present
```

For secure mode:

```text
guest/user/admin -> probe-d missing; other probes present
```

### Root Cause

The popup probe relies on an event-only report path from a document that may
navigate away or unload before it can post a message to the opener. It also does
not distinguish popup-blocked cases from successful navigations. As a result,
`timeout-or-navigated` conflates several browser outcomes and cannot be treated
as a stable oracle.

### Evidence

- Manual CP2 output pasted by the user shows almost all rows as `missing timeout-or-navigated`.
- Existing tests pass:
  - `node --test lab/lab08-xss-leak-redireacts/tests/*.test.js`
  - `docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml config`
- Docker runtime audit could not be run from Codex due Docker socket permission denial.
- Relevant files:
  - `lab/lab08-xss-leak-redireacts/attacker/server.js`
  - `lab/lab08-xss-leak-redireacts/browser-runner/navigation-audit.js`
  - `lab/lab08-xss-leak-redireacts/browser/start-browser.sh`
  - `lab/lab08-xss-leak-redireacts/docs/CP2.md`
  - `lab/lab08-xss-leak-redireacts/tests/cp2_attacker.test.js`
  - `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`

## Solution Design

### Approach

Make the current raw measurement more honest first, then add a same-origin CSP
report collection path so the attacker origin can receive browser-generated CSP
reports even if the popup document navigates away. Keep all rows raw and avoid
role inference in the student UI.

If the report-backed browser run still fails the role-to-probe mapping, update
the lab to state that the `form-action` navigation oracle is not validated in
the pinned Chromium and keep it as a failed experiment rather than shipping an
artificial oracle.

### Changes Required

1. **Attacker raw outcome clarity** (`attacker/server.js`):
   - Detect `window.open(...) === null` and record `navigationOutcome: "popup-blocked"`.
   - Add raw fields such as `popupOpened`, `eventCount`, and `reportCount`.
   - Do not classify popup blocked or report timeout as successful no-violation evidence.

2. **CSP report collection** (`attacker/server.js`):
   - Add `report-uri /csp-report?rid=...&probe=...` to `/probe-nav.html`.
   - Add `POST /csp-report?rid=...&probe=...` to store raw CSP report JSON in memory by request id.
   - Add `GET /csp-report?rid=...` for the attacker page to poll same-origin report status.
   - Keep stored reports bounded in memory to avoid unbounded growth during repeated lab use.

3. **Browser measurement environment** (`browser/start-browser.sh`):
   - Add `--disable-popup-blocking` to the pinned Chromium startup.
   - Keep local-only host exposure unchanged: only `127.0.0.1:6080` and `127.0.0.1:9222`.

4. **Navigation audit validation** (`browser-runner/navigation-audit.js`):
   - Treat a row as `present` if either event data or CSP report data exists.
   - Fail diagnostics on any `popup-blocked` row.
   - Validate exact expected mapping, not only “one missing probe”.
   - Include secure-mode diagnostics for `landing` collapse if practical in the same run; otherwise create a second secure audit mode.

5. **Docs and reports**:
   - Update CP2 docs to describe browser-generated CSP reports to attacker origin as allowed evidence.
   - Explain that CSP reports are attacker-controlled-origin reports, not victim response reads, observer logs, proxy logs, HAR, DevTools, or Playwright network data.
   - Update report template to include `popupOpened`, event/report counts, and exact expected mapping.

## Acceptance Criteria

- [ ] `window.open` blocked cases are visible as `popup-blocked`, not hidden as `timeout-or-navigated`.
- [ ] CP2 raw JSON includes enough fields to separate event report, CSP report, popup blocked, and timeout.
- [ ] In Docker Chromium, repeated popup probes show `popup-blocked = 0`.
- [ ] `RUNNER_MODE=navigation-audit SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner` passes only when:
  - guest maps to `probe-a`,
  - user maps to `probe-b`,
  - admin maps to `probe-c`.
- [ ] Secure-mode validation shows all states collapse to `probe-d`, or the docs clearly state secure validation must be run separately.
- [ ] Student UI remains “Raw Observations Only” and does not show role labels, inferred target, confidence, or answer.
- [ ] CP2 attacker code still does not use victim login/logout, `/session/state`, `/debug/events`, observer events, proxy logs, HAR, DevTools Protocol, Playwright network events, `response.url()`, `request.redirectedFrom()`, or cross-origin body/header/DOM/cookie reads.
- [ ] If Chromium still cannot produce a stable mapping, docs and `context/research/job018/validate.md` mark the oracle as not validated.

## Testing Changes

- [ ] Update `cp2_attacker.test.js`:
  - `/probe-nav.html` emits CSP with `report-uri`.
  - `/csp-report` accepts report JSON and exposes raw status by request id.
  - CP2 page records popup-blocked separately.
  - CP2 page still hides role names and inference labels.
- [ ] Update `lab08_static.test.js`:
  - browser startup includes `--disable-popup-blocking`.
  - navigation audit checks exact probe mapping.
  - docs mention CSP report evidence and forbidden evidence boundaries.
- [ ] Run existing tests:
  - `node --test lab/lab08-xss-leak-redireacts/tests/*.test.js`
  - `docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml config`
- [ ] Runtime validation, run by a developer with Docker access:
  - `RUNNER_MODE=navigation-audit SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner`
  - inspect `results/navigation-audit/summary.md`
  - inspect `results/navigation-audit/validation/navigation-audit-navigation-diagnostics.json`

## Implementation Steps

1. [ ] Add popup-blocked detection and raw outcome fields in `attacker/server.js`.
2. [ ] Add CSP report receive/poll endpoints with bounded in-memory storage.
3. [ ] Add `report-uri` to `/probe-nav.html` CSP and poll report status from CP2 UI.
4. [ ] Add `--disable-popup-blocking` to browser startup.
5. [ ] Update navigation audit diagnostics to require exact probe mapping.
6. [ ] Update CP2 docs, setup docs, and report template.
7. [ ] Update unit/static tests.
8. [ ] Run unit/static/compose tests.
9. [ ] Run Docker navigation audit outside sandbox.
10. [ ] If audit fails, mark CP2 primary as not validated and document the failed raw measurements.

## Risk Assessment

| Risk | Impact | Mitigation |
|------|--------|------------|
| CSP reports are delayed or not delivered before popup navigation completes | High | Poll same-origin report endpoint with bounded timeout and record timeout distinctly |
| Browser popup blocking still affects repeated probes | High | Start Docker Chromium with `--disable-popup-blocking` and expose `popup-blocked` rows |
| CSP `form-action` still reports initial victim action rather than final redirect target | High | Require exact runtime mapping; if it fails, do not ship this oracle as primary |
| Report endpoint is mistaken for forbidden server-side oracle | Medium | Document that it only receives browser-generated CSP reports from attacker-controlled policy |
| In-memory report storage leaks across runs | Low | Key by request id and prune old entries |

## Out Of Scope

- Do not switch CP2 primary back to `fetch/connect-src` in this fix.
- Do not add Internet-facing services or real domains.
- Do not weaken `SameSite=Lax; Secure; HttpOnly` for primary mode.
- Do not use observer, proxy logs, DevTools, HAR, or Playwright network data as the attacker oracle.
- Do not add role inference to the student attacker UI.

## TODO Checklist

- [x] Implement fix
- [x] Update tests
- [x] Update docs
- [x] Run static/unit checks (50/50 pass)
- [ ] Run navigation audit with Docker access (pending user-host run)
- [ ] Record validation result in `context/research/job018/validate.md`

## Implementation Steps

1. [x] Add popup-blocked detection and raw outcome fields in `attacker/server.js`.
2. [x] Add CSP report receive/poll endpoints with bounded in-memory storage.
3. [x] Add `report-uri` to `/probe-nav.html` CSP and poll report status from CP2 UI.
4. [x] Add `--disable-popup-blocking` to browser startup.
5. [x] Update navigation audit diagnostics to require exact probe mapping.
6. [x] Update CP2 docs, setup docs, and report template.
7. [x] Update unit/static tests.
8. [x] Run unit/static/compose tests (50/50 pass).
9. [ ] Run Docker navigation audit outside sandbox (pending user-host run).
10. [ ] If audit fails, mark CP2 primary as not validated (pending runtime).
