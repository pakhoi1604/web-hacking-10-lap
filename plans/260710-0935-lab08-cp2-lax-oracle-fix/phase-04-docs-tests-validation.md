---
phase: 4
title: "Update Docs Tests And Validation Records"
status: completed
priority: P2
dependencies: [1, 2, 3]
---

# Phase 4: Update Docs Tests And Validation Records

## Overview

Update student-facing docs, regression tests, and validation notes so Lab08 no longer asks students to infer from no-signal data.

## Requirements

- Functional: docs explain `SameSite=Lax` is retained and why cookie is only a state precondition.
- Functional: docs explain `all-present` and `all-missing` are failed measurements.
- Functional: add research-fidelity note tying the lab to the documented XS-Leaks primitive and noting Chromium-specific behavior.
- Functional: record exact browser/runtime metadata in final validation docs.
- Functional: include a pass/fail evidence summary with raw observation and validation-only boundary.
- Functional: provide one-command validation for insecure and secure modes.
- Non-functional: no lab text should claim CP2 is validated unless runner passes.

## Architecture

Documentation split:

```text
guide.md / docs/CP2.md:
  student model, raw observations, forbidden evidence

setup-lap-env.md:
  exact one-command runtime validation commands

context/research/job018/validate.md:
  latest validation status, runtime record, pass/fail evidence summary

tests:
  code shape, forbidden evidence, no-signal classifier, docs claims
```

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/docs/CP2.md`
- Modify: `lab/lab08-xss-leak-redireacts/guide.md`
- Modify: `lab/lab08-xss-leak-redireacts/setup-lap-env.md`
- Modify: `lab/lab08-xss-leak-redireacts/tests/cp2_attacker.test.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`
- Modify: `context/research/job018/validate.md`

## Implementation Steps

1. Update CP2 docs with exact pass/fail signal table.
2. Add research-fidelity note:
   - lab follows XS-Leaks `form-action` cross-origin redirect primitive;
   - behavior is Chromium-specific;
   - if pinned Chromium does not validate, result must be recorded as failure.
3. Add warning: `all probes present` means no signal.
4. Add "cookie note": attack is redirect side-effect leak; cookie only carries victim private state in this toy lab.
5. Add exact browser/runtime record section:
   - Chromium version;
   - Playwright version;
   - Docker image;
   - host-exposed ports;
   - sample count;
   - secure/insecure mode.
6. Add pass/fail evidence summary format:
   - attacker-visible raw rows;
   - validation-only ground truth;
   - final classifier result;
   - reason code.
7. Update setup docs with one-command insecure and secure navigation audit commands.
8. Add tests for:
   - no role inference in student UI;
   - no-signal classification;
   - `SameSite=Lax` primary retained;
   - optional fetch comparison not primary.
9. Record whether runtime validation passed, failed, or is pending user Docker run.

## Success Criteria

- [x] Docs do not overclaim CP2 success.
- [x] Tests pass locally.
- [x] Runtime status is recorded as pass/fail/pending with exact date.
- [x] User can run one command to validate CP2.
- [x] Final validation note includes research fidelity, exact runtime metadata, and pass/fail evidence summary.

## Outcome

`docs/CP2.md`, `guide.md`, `setup-lap-env.md`, `cp/cp2_guide.md`, and
`context/research/job018/validate.md` now document the no-signal failure mode.
Local Node tests and Compose config checks pass.

## Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Docs become too cautious and weaken learning goal | Low | Keep the intended oracle, but label validation status honestly |
| Tests only check strings | Medium | Add classifier unit tests where practical |
