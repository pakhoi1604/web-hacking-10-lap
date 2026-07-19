---
title: "Lab08 CP2a 4096 Capacity Recalibration"
description: "Instrument and rerun Lab08 CP2a through a hard 4096-hold limit, then conditionally compare one immutable-pinned older Chromium build."
status: pending
priority: P1
branch: "main"
tags: [lab08, xs-leak, experimental, chromium, cp2a]
blockedBy: []
blocks: [260715-1618-lab08-connection-pool-xsleak]
created: "2026-07-19T07:25:46.189Z"
createdBy: "ck:plan"
source: skill
---

# Lab08 CP2a 4096 Capacity Recalibration

## Overview

Characterise, rather than assume, the local Chromium HTTP/1.1 connection-pool
limit through a pre-registered attacker-only sweep ending at 4096 holds. The
previous CP2a sweep stopped at 320 while `pool-server` itself was capped at
384, so it cannot distinguish a larger browser pool from incomplete hold
allocation. This plan adds validation-only per-trial accounting before it
changes the bound.

This is a feasibility successor to the blocked
`260715-1618-lab08-connection-pool-xsleak` plan. It supplies evidence for a
future review but does **not** reopen that plan, implement CP2b/CP2c, access a
victim role, or claim a working XS-Leak.

## Non-negotiable guardrails

- Run only on the Lab08 Docker bridge, its static fake DNS names, and
  localhost-bound noVNC/CDP ports. No public endpoint, real account, proxy, or
  external browser profile is in scope.
- Run exactly one browser-runner trial at a time; no parallel workers, retry
  fan-out, or automatic rerun after a terminal result.
- Hard cap one trial at 4096 attempted holds. Set explicit container
  `nofile`, CPU, memory, hold-lease, acquisition, separator, and whole-run
  timeouts before starting. Refuse the run if the preflight cannot provide
  sufficient local file descriptors/memory rather than competing with the
  host.
- Hold lifecycle/accounting, server snapshots, CDP, and browser metadata are
  validation-only. The attacker-visible surface remains only its own separator
  iframe timing. No victim URL, cookie, observer event, redirect host, or role
  data may enter any result.
- CP2b ordering and CP2c blind inference are explicitly out of scope in every
  outcome. A transition merely earns a new reviewed plan; it is not permission
  to continue.

## Phases

| Phase | Name | Status |
|-------|------|--------|
| 1 | [Instrumented capacity calibration](./phase-01-instrumented-capacity-calibration.md) | Pending |
| 2 | [Run and classify Chromium 149](./phase-02-run-and-classify-chromium-149.md) | Pending |
| 3 | [Conditional alternate-build feasibility](./phase-03-conditional-alternate-build-feasibility.md) | Pending |

## Dependencies

| Relationship | Plan | Status |
|---|---|---|
| Successor evidence for | `260715-1618-lab08-connection-pool-xsleak` | Blocked at CP2a after 16--320 produced `capacity-calibration-failed` |

- Research rationale:
  [Chromium connection-pool reproduction gap](../260715-1618-lab08-connection-pool-xsleak/research/260719-1419-chromium-pool-reproduction-gap.md).
- The 2025 Chromium pool-gating change makes 2048/4096 a hypothesis to test,
  not a release-specific conclusion. See the source links recorded in that
  research report.

## Current touchpoints

- `lab/lab08-xss-leak-redireacts/attacker/server.js` — attacker-only trial
  lifecycle and separator iframe.
- `lab/lab08-xss-leak-redireacts/browser-runner/pool-calibration.js` — bounded
  count schedule, orchestration, classification, and result schema.
- `lab/lab08-xss-leak-redireacts/pool-server/server.js` — streaming holds and
  validation-only per-trial lifecycle snapshots.
- `lab/lab08-xss-leak-redireacts/docker-compose.yml` — runner/pool/proxy
  limits, environment bounds, and local-only execution.
- `lab/lab08-xss-leak-redireacts/browser-runner/Dockerfile` — only Phase 3 may
  change the pinned Chromium image.
- `lab/lab08-xss-leak-redireacts/tests/pool-calibration.test.js` and
  `tests/lab08_static.test.js` — schema, bounds, no-role-data, and command
  contracts.

## Acceptance gate

A valid Chromium-149 transition requires all of the following at one tested
count: three serial samples stall before release; each has a full
validation-only hold-acquisition snapshot; its median separator latency meets
the registered stall window; the immediately preceding tested count has zero
stalls; and three controlled-slot samples stall as predicted. Any rejected,
expired, incomplete, leaked, or noisy hold allocation is an inconclusive
failure, not a capacity finding.

If this gate does not pass at or below 4096, Phase 3 may test one, and only
one, separately pinned alternate build using the same protocol. If it still
does not pass, the terminal result is non-reproduction; no bound increase or
third browser build is allowed by this plan.
