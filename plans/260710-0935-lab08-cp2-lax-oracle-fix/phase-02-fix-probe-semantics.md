---
phase: 2
title: "Fix Probe Semantics And Preconditions"
status: completed
priority: P1
dependencies: [1]
---

# Phase 2: Fix Probe Semantics And Preconditions

## Overview

Make the attacker probe honest and compatible with the documented `SameSite=Lax` navigation pattern. The goal is not to infer role in UI; the goal is clean raw observations.

## Requirements

- Functional: raw rows distinguish event-present, report-present, popup-blocked, timeout, and no-signal.
- Functional: correct CSP policy construction if Phase 1 shows `form-action` sources are malformed or mismatched.
- Functional: separate navigation status from CSP event/report evidence.
- Functional: define and enforce a raw JSON schema for CP2 observations.
- Functional: remove ambiguous `timeout-or-navigated` as a conclusion; keep timeout only as raw status.
- Functional: runner confirms victim session exists before CP2 run.
- Non-functional: primary session cookie remains `SameSite=Lax; Secure; HttpOnly`.

## Architecture

Keep the trigger as:

```text
attacker popup -> probe page -> GET form submit to victim -> victim 302 to role target
```

Probe semantics:

```text
navigation_status = popup-opened | submitted | timeout | navigated-away | popup-blocked
csp_event_status = present | missing
csp_report_status = present | missing | timeout
blocked_uri = raw browser blockedURI
row_signal = derived only by runner classifier, not by student UI
matrix_signal = single-probe | no-signal | ambiguous | wrong-signal
```

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/attacker/server.js`
- Possibly modify: `lab/lab08-xss-leak-redireacts/victim/server.js`

## Implementation Steps

1. Correct policy construction if required:
   - include exact victim form action origin;
   - include exact candidate redirect origin;
   - avoid accidental source mismatch due trailing slash, port, scheme, or host alias.
2. Rename/clarify `navigationOutcome` values:
   - `blocked-by-csp`
   - `timeout`
   - `submitted`
   - `navigated-away`
   - `popup-blocked`
   - `report-received`
3. Split raw evidence fields:
   - navigation status;
   - CSP event evidence;
   - CSP report evidence;
   - timing fields.
4. Define raw JSON schema:
   - `schemaVersion`;
   - `runId`;
   - `sampleId`;
   - `probeId`;
   - `requestId`;
   - `navigation`;
   - `cspEvent`;
   - `cspReport`;
   - `timing`;
   - `rawNote`.
5. Do not close popup immediately if doing so can suppress report collection; wait for bounded report polling when practical.
6. Include raw `originalPolicy`, `blockedURI`, event count, report count, and elapsed time.
7. Add an optional local-only runner path to confirm victim `/` redirects to the expected role target after login.
8. Ensure attacker UI only says raw observations and no target labels.

## Success Criteria

- [x] Raw JSON has enough data to explain all-present failures.
- [x] Raw JSON follows documented schema.
- [x] Navigation status is not conflated with CSP event/report evidence.
- [x] No UI or JSON field treats `timeout` as a successful no-violation conclusion.
- [x] Student UI still does not infer target/role.
- [x] Missing session is reported as invalid precondition in runner validation.
- [x] Primary cookie remains `SameSite=Lax; Secure; HttpOnly`.

## Outcome

Attacker rows now use `schemaVersion`, `navigation`, `cspEvent`,
`cspReport`, and `timing`. The student UI still displays raw observations only;
all role interpretation remains in the validation runner.

## Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Probe semantics become too complex for students | Medium | Keep UI raw; put interpretation in docs/runner only |
| Delayed popup close creates UX noise | Low | Use bounded timeout and close after collection |
