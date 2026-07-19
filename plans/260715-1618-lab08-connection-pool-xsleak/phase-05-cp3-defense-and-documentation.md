---
phase: 5
title: "CP3 defense and documentation"
status: pending
priority: P1
dependencies: [4]
---

# Phase 5: CP3 defense and documentation

## Overview

Apply the real mitigation—removing state-dependent redirect hostname topology—
then update the student material and regression suite so the lab accurately
states both successful and failed feasibility outcomes.

## Requirements

- Secure mode sends both `user` and `admin` first to
  `portal.victim.test/post-login`; authorization occurs after that location.
- Run the exact CP2c harness in secure mode. An equivalent/no-signal
  distribution is required; role-specific separation is a regression.
- Preserve the CSP form-navigation experiment as a labeled negative control.
- Documentation never guarantees portability across all Chromium builds.

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/docker-compose.secure.yml`
- Modify: `lab/lab08-xss-leak-redireacts/victim/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/redirect-targets/server.js`
- Modify: `lab/lab08-xss-leak-redireacts/guide.md`
- Modify: `lab/lab08-xss-leak-redireacts/docs/CP1.md`
- Modify: `lab/lab08-xss-leak-redireacts/docs/CP2.md`
- Modify: `lab/lab08-xss-leak-redireacts/docs/CP3.md`
- Modify: `lab/lab08-xss-leak-redireacts/docs/defense.md`
- Modify: `lab/lab08-xss-leak-redireacts/glossary.md`
- Modify: `lab/lab08-xss-leak-redireacts/setup-lap-env.md`
- Modify: `lab/lab08-xss-leak-redireacts/script.sh`
- Modify: `lab/lab08-xss-leak-redireacts/tests/*.test.js`
- Create: `context/research/job020/` research, adoption, and validation notes
- Modify: `research.md`
- Modify: `context/research/checklist.md`

## Implementation Steps

1. Assert secure topology has no follow-up role-specific redirect hostname;
   render role-specific toy content only after the common portal entrypoint.
2. Execute CP2c's exact calibration/classifier workflow for insecure, secure,
   and common-host negative-control runs. Reject a secure role predictor.
3. Update docs to teach CP0/CP2a/CP2b as hard prerequisites, manual popup
   start as user-activation realism, and CP2c as a blinded measurement—not a
   body/header read or an automatic exploit recipe.
4. Replace obsolete primary-CSP claims in current guides and plan summaries;
   retain links to Job018/Job019 as negative-control provenance.
5. Add regression tests for topology, direct H1 path, browser flags, source
   boundaries, raw-result schemas, secure collapse, and no-delete preservation
   of prior research.
6. Record the exact browser build/image digest, calibration outcomes, runtime
   commands, and either successful evidence or feasibility failure in Job020.
7. Run syntax, Node tests, insecure/secure Compose config, noVNC/CDP smoke,
   CP0, CP2a, CP2b, CP2c, and secure audit. Do not mark the lab reproduced if
   a preceding gate failed.

## Success Criteria

- [ ] Secure user/admin first redirects are identical and CP2c cannot
  distinguish roles above the pre-registered baseline.
- [ ] Documentation explains the original connection-pool mechanism and the
  CSP experiment's rejected status with no overclaim.
- [ ] Tests and validation artifacts let a new evaluator reproduce either a
  valid result or an honest no-signal outcome.

## Risk Assessment

It is easy to move the role-dependent hostname one hop later. Add tests that
follow the full secure redirect chain and assert every externally navigated
hostname before the portal is shared.
