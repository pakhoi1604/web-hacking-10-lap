---
title: "Lab08 Cross-Platform Insecure Browser Lab"
description: "Build Lab08 from its clean skeleton as an insecure-only, native multi-architecture Chromium fixture following the repository's victim/attacker/infra Docker layout."
status: in-progress
priority: P1
branch: "main"
tags: [feature, infra, security, experimental, lab08, xs-leak, cross-platform]
blockedBy: []
blocks: []
created: "2026-07-21T11:23:57.381Z"
createdBy: "ck:plan"
source: skill
---

# Lab08 Cross-Platform Insecure Browser Lab

## Overview

Deliver the source document's minimal, insecure-only Lab08 fixture: two application services (`victim`, `attacker`), authoritative in-network DNS, and a pinned prebuilt multi-architecture Chromium desktop container. Students run `docker compose up --build`, open only `https://localhost:3001/`, and never configure a host browser, DNS, or hosts file.

## Scope Challenge

- Existing code: Lab08 has been cleaned by the user. It retains only a root Node test manifest, an empty Compose skeleton, and selected top-level documentation; no prior runtime services, browser image, results, or source code remain.
- Minimum change: create the four-service fixture from scratch using the established `victim/`, `attacker/`, and `infra/` layout; make DNS and Compose deterministic.
- Deferred deliberately: secure mode, defense/gateway/observer services, alternate classifiers, retry/telemetry systems, browser-runner, NetLog parsing, and historic-browser matrix work.
- Selected mode: REDUCTION. This is a new insecure teaching fixture, not a claim of exact historical reproduction on every Chromium build.

## Target Architecture

```text
Host browser -> https://localhost:3001/ -> pinned prebuilt Chromium desktop
                                             |
                                             | internal Docker DNS only
                                             v
             attacker.test + *.attacker.test -> attacker :80
             auth/admin/app.victim.test      -> victim   :80
             all other names                 -> REFUSED
```

Only `browser` publishes `127.0.0.1:3001`. The Docker network is `internal: true`; app and DNS ports never reach the host.

## Non-Negotiable Contracts

- Insecure-only: no secure mode, defense, gateway, observer, database, cache, parser, or second browser runner.
- Browser: a versioned LinuxServer Chromium image pinned by multi-architecture manifest digest; no `infra/browser/Dockerfile`, custom VNC/noVNC/websockify source, host profile mount, or CPU emulation default.
- Victim: `auth.victim.test/login` returns `303` to `admin.victim.test/0` or `app.victim.test/0`; the responses differ only by `Location`. `paper_role` is `HttpOnly; SameSite=Lax`; invalid/missing role returns `400`.
- Attacker: preserve the upstream `SOCKETLIMIT=255`, host sequence, popup/opener and iframe choreography, waits, cache-busting, cleanup, and fixed `result > 500` branch. Local URLs are the only allowed PoC changes.
- DNS: authoritative only for declared `.test` records; public and undeclared names return `REFUSED`; no forwarding.
- Evidence: distinguish fixture startup, popup preconditions, upstream completion, fixed-threshold failure, and behavioral reproduction. Never tune timing, flags, holder count, order, or classifier after observing a run.

## Cross-Plan Dependencies

None. The former overlapping Lab08 plan directories are no longer present in `plans/`.

## Decision Gates

1. Freeze the source contract and create the clean Lab08 directory skeleton before application work.
2. Record verified multi-architecture image digests and browser versions before application changes.
3. Keep source-faithful attacker choreography as a static contract before Compose integration.
4. Treat each host/architecture smoke result independently; an unsuccessful oracle is an honest result, never a tuning trigger.

## Phases

| Phase | Name | Status |
|-------|------|--------|
| 1 | [Create skeleton and freeze contract](./phase-01-freeze-scope-and-preserve-legacy.md) | Completed |
| 2 | [Pin multi-architecture dependencies](./phase-02-pin-multi-architecture-dependencies.md) | Completed |
| 3 | [Implement victim contract](./phase-03-implement-victim-contract.md) | Pending |
| 4 | [Adapt upstream attacker PoC](./phase-04-adapt-upstream-attacker-poc.md) | Pending |
| 5 | [Compose DNS and browser infrastructure](./phase-05-compose-dns-and-browser-infrastructure.md) | Pending |
| 6 | [Document one-command workflow and tests](./phase-06-document-one-command-workflow-and-tests.md) | Pending |
| 7 | [Qualify supported platforms](./phase-07-qualify-supported-platforms.md) | Pending |

## Dependencies

- Docker Desktop/Engine with Compose is required at implementation time; no host-side language runtime is required for students.

## Validation Log

### Planner Verification

- **Tier:** Full (7 phases)
- **Claims checked:** 19
- **Verified:** 16 | **Pending external evidence:** 3 | **Failed:** 0
- Clean-skeleton state verified: `lab/lab08-xss-leak-redireacts/docker-compose.yml` is empty; `package.json` contains only the root Node test script; no `victim/`, `attacker/`, `infra/`, `tests/`, or prior browser stack exists.
- Plan-scope scan verified: no unfinished Lab08 plan directory remains, so this plan has no cross-plan blockers or dependents.
- Docker layout reference verified from Labs 01–04: app images use service-local Dockerfiles; `victim/` and `defense/` are paired only when a secure mode exists; `infra/` holds support services; Compose services use direct `build`, `container_name`, `environment`, `depends_on`, `networks`, and loopback port bindings.
- External evidence still required: a pinned multi-arch Chromium manifest digest, per-architecture Chromium version, upstream PoC baseline, and smoke evidence for the four supported host environments.

### Whole-Plan Consistency Sweep

- Files reread: `plan.md` and phases 1-7.
- Decision deltas checked: clean-skeleton starting state, Lab01–04 Docker conventions, no secure overlay, service-local Node Dockerfiles, prebuilt browser image, four-service Compose contract, HTTP victim cookie contract, and upstream fixed-threshold evidence policy.
- Reconciled stale references: legacy archive, current combined router, custom browser/noVNC stack, legacy test/result assumptions, the phase-one legacy-preservation label, and deleted cross-plan references.
- Unresolved contradictions: 0.

### Phase 1–2 Implementation Sync

- **Date:** 2026-07-21
- **Status:** Phase 1 and Phase 2 completed; overall plan remains in progress.
- **Artifacts:** `contracts/lab.json`, `contracts/images.json`, `docker-compose.yml`, `infra/dns/Corefile`, `README.md`, `tests/skeleton-contract.test.js`, and `tests/image-contract.test.js`.
- **Validation:** `npm test` passed; `docker compose config` passed.
- **Runtime evidence:** Pinned LinuxServer Chromium image reports `Chromium 150.0.7871.124 built on Debian GNU/Linux 13 (trixie)`.
