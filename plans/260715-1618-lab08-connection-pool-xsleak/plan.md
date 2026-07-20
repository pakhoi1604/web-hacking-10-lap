---
title: "Lab08 Chromium Connection-Pool XS-Leak Reproduction"
description: "Replace the failed CSP CP2 with a gated, local-only reproduction of the Chromium connection-pool redirect-host XS-Leak."
status: blocked
priority: P2
branch: "main"
tags: [feature, infra, security, experimental, lab08, xs-leak]
blockedBy: []
blocks: []
created: "2026-07-15T09:18:37.486Z"
createdBy: "ck:plan"
source: skill
---

# Lab08 Chromium Connection-Pool XS-Leak Reproduction

## Overview

Replace Lab08's rejected CSP `form-action` CP2 primary path with the original
XSS-Leak primitive: Chromium connection-pool exhaustion, stalled `GroupId`
ordering, and attacker-owned iframe timing. The implementation starts with two
roles (`user`, `admin`) and advances only through explicit feasibility gates.

Existing noVNC, pinned Chromium, lab CA, HTTPS ingress, victim session,
observer, secure mode, and Node test style are reused. CSP navigation remains
as a documented negative control; it is not removed or presented as the
primary oracle.

## Scope Challenge

- Existing code: `browser`, `certs`, `infra`, `victim`, `attacker`,
  `observer`, and the runner already provide the controlled browser, TLS,
  HTTPS routing, toy state, and raw-result separation.
- Minimum change: add wildcard local DNS and a pool-origin service; replace
  only CP2's measurement engine and its test/docs contracts. Keep CP1/CP3.
- Complexity: more than eight files and two new services are justified because
  wildcard hostnames and hundreds of independent long-lived origins are core
  properties of the primitive, not optional infrastructure.
- Selected mode: hold scope. No four-role classifier, public exposure, ZAP in
  CP2, browser-version claim, or fallback oracle.

## Non-Negotiable Invariants

```text
attacker.test != victim.test                 # cross-site
browser -> DNS -> gateway/origin             # no explicit forward proxy
ALPN == http/1.1; QUIC disabled; Alt-Svc absent
admin.victim.test < ajj.pool.attacker.test < app.victim.test
all comparator hosts use HTTPS :443
attacker classifier consumes separator iframe timing only
all role/observer/proxy/CDP data is validation-only and joined after trials
secure mode: every role's first redirect host == portal.victim.test
```

## Architecture

```text
noVNC host UI -> pinned Chromium container
                         |
                         | direct HTTPS / HTTP/1.1, local DNS
                         v
              CoreDNS -> existing nginx gateway
                         |-- attacker.test -> attacker service
                         |-- auth.victim.test -> victim service
                         |-- admin/app/portal.victim.test -> redirect targets
                         `-- *.pool.attacker.test -> pool-server

pool-server: blockers, separator, clock
observer: validation-only blind sequence and post-run ground truth
```

## Phases

| Phase | Name | Status |
|-------|------|--------|
| 1 | [CP0 topology and protocol](./phase-01-cp0-topology-and-protocol.md) | Completed: environment audit passed |
| 2 | [CP2a capacity calibration](./phase-02-cp2a-capacity-calibration.md) | Chromium 149: variable post-publication capacity observed |
| 3 | [CP2b ordering control](./phase-03-cp2b-ordering-control.md) | Pending: paper-140-http source-faithful validation |
| 4 | [CP2c blind inference](./phase-04-cp2c-blind-inference.md) | Pending: blocked by CP2b |
| 5 | [CP3 defense and documentation](./phase-05-cp3-defense-and-documentation.md) | Pending: blocked by CP2c |

## Dependencies

- Research: [Job019 CP2 failure analysis](../../context/research/job019/analysis.md)
- Source mechanism: https://blog.babelo.xyz/posts/cross-site-subdomain-leak/
- Superseded completed plan: `260710-0935-lab08-cp2-lax-oracle-fix`; it
  recorded the CSP feasibility failure and does not block this plan.

## Global Acceptance Gate

Do not call CP2 reproduced unless the same pinned browser build passes every
gate in order: CP0 environment → CP2a capacity → CP2b ordering controls →
CP2c blinded inference. A failed gate produces a documented `no-valid-signal`
result, not a synthetic fallback.

## Out Of Scope

- General-purpose scanning, Internet exposure, real domains, real accounts.
- Browser auto-update/version claims without measured proof.
- HTTP/2, HTTP/3, a forward proxy, ZAP, CSP reports, `fetch()`, or observer
  data as the CP2 attacker oracle.
- Deleting existing CSP experiment files; retain them as negative-control
  evidence under the repository's no-delete rule.

## Open Questions

- Which exact pinned Chromium revision first passes CP2a and CP2b locally?
- Does the browser container need dedicated CPU/memory limits to keep the
  timing distribution stable on the target host?
