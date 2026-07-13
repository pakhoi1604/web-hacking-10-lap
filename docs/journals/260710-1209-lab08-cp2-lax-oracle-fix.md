---
date: 2026-07-10
topic: lab08-cp2-lax-oracle-fix
---

# Lab08 CP2 Lax Oracle Fix

## Context

Lab08 CP2 was producing identical CSP violation output for every popup
navigation probe. The plan required keeping `SameSite=Lax` primary unless
Chromium runtime validation proved no reliable oracle.

## What Happened

Implemented a deterministic navigation classifier, split raw attacker rows into
navigation/event/report/timing fields, and added validation-only diagnostics for
CSP policy construction and request correlation. Runtime validation in Chromium
149 showed insecure guest/user/admin all produced `all-probes-present`.

## Decisions

- Do not present the SameSite=Lax `form-action` navigation path as validated
  primary CP2 behavior.
- Treat all-present and all-missing matrices as no-signal failures.
- Keep `fetch/connect-src` as optional comparison only.
- Accept secure `secure-equivalent-no-signal` only as CP3 no-role-leak evidence.

## Next

Future CP2 work should either document this as a failed realistic oracle
investigation or choose a different browser-observable primitive with fresh
runtime evidence.
