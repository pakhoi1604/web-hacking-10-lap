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
