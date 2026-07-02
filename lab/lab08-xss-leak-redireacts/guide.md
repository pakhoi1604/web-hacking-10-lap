## Ethical Use (Read First)

- Run this lab only on localhost or in a private Docker network.
- Do not expose any service from this lab to the public Internet.
- Do not test these techniques on external systems without explicit written authorization.
- Treat all flags/secrets as training data and focus on remediation after reproduction.

# Lab08 - Phase 1 XS-Leak Redirect Feasibility

Phase 1 measures whether a normal attacker-origin page can observe a repeatable
browser side effect when a victim endpoint redirects to different cross-origin
hostnames for fake states `guest`, `user`, and `admin`.

This phase intentionally separates:

- attacker-observed data from normal page JavaScript,
- ground truth from victim/proxy/target services,
- debug traces from Playwright or browser tooling.

The feasibility result is valid only if the attacker-observed signal
distinguishes insecure redirects and the negative-control baseline stops
distinguishing states when all states redirect to `landing.lab08.test`.

## Debug and Ground Truth Endpoints

This lab intentionally keeps debug and ground-truth endpoints for teaching and
validation.

These endpoints help students compare the real redirect target with what the
attacker page can infer. They are not part of the attacker model.

Allowed use:

- checking server-side ground truth after an experiment
- validating CP1 redirect behavior
- resetting lab state
- grading and regression tests

Forbidden use:

- using debug endpoints as the CP2 oracle
- reading observer logs from attacker code
- computing inferred state from `/debug/events`, `/health`, observer `/events`,
  proxy logs, Playwright network APIs, HAR, or server logs

The CP2 result must be based only on browser-exposed attacker-origin signals.

## CP1 Implementation Prepared In Phase 3

Phase 3 prepares the implementation needed for CP1. It is an implementation
stage for the lab designer and agent, not a standalone student-facing lesson.

For CP1 setup, use the victim page at `http://127.0.0.1:5008/` to set fake
state to `guest`, `user`, or `admin`, then trigger `/redirect`.

For CP1 verification, inspect the redirect `Location` header and compare it
with `/debug/events` or observer ground truth after the experiment. Attacker
inference remains out of scope for Phase 3.
