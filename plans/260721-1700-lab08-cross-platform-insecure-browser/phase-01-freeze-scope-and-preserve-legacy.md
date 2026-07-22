---
phase: 1
title: "Create skeleton and freeze contract"
status: completed
priority: P1
dependencies: []
---

# Phase 1: Create skeleton and freeze contract

## Overview

Freeze the requested insecure-only contract and establish the clean Lab08 skeleton before any application work. The user has already removed the old Lab08 runtime, so this phase must not assume that legacy files can be reused or moved.

## Requirements

- Functional: record the approved source contract in `contracts/lab.json`; create the repository-standard service and test directories.
- Non-functional: retain the user's remaining top-level documentation; do not recreate a `defense/` directory or a secure Compose overlay.

## Architecture

The active lab begins with a root test manifest and documentation. New application code lives in `victim/` and `attacker/`; support configuration lives in `infra/dns/`; contract metadata, tests, and results receive dedicated folders. This matches the service-local Dockerfile layout used by Labs 03–04.

## Related Code Files

- Create: `lab/lab08-xss-leak-redireacts/contracts/lab.json`
- Create: `lab/lab08-xss-leak-redireacts/victim/`, `attacker/`, `infra/dns/`, `tests/`, `results/`
- Modify: `lab/lab08-xss-leak-redireacts/README.md`, `guide.md`, `report.md`

## Implementation Steps

1. Record the clean-skeleton baseline and the user-owned documentation files that must remain in place.
2. Encode immutable source constraints: insecure-only, four services, internal subnet, host GUI port, hostnames, `303` redirect, 255 holders, blocker/comparator/clock routes, and fixed threshold.
3. Create the standard directories: `victim/`, `attacker/`, `infra/dns/`, `contracts/`, `tests/`, and `results/`.
4. Define the common Node service Dockerfile pattern: pinned Node base image, `WORKDIR /app`, copy package manifests, deterministic dependency install, copy service source, then `CMD ["node", "server.js"]`.
5. Add a static skeleton test that rejects `defense/`, `docker-compose.secure.yml`, custom browser Dockerfiles, and unapproved runtime services.

## Success Criteria

- [x] The clean-skeleton baseline and retained documentation are recorded.
- [x] `contracts/lab.json` expresses every immutable fixture contract.
- [x] The standard service/test/infra directory layout exists.
- [x] Active implementation tree has no `defense/`, secure overlay, or custom browser Dockerfile.

## Implementation Notes

- Created the standard Lab08 skeleton under `lab/lab08-xss-leak-redireacts/`.
- Recorded immutable insecure-only constraints in `contracts/lab.json`.
- Added `tests/skeleton-contract.test.js` to reject secure-mode artifacts, a custom browser Dockerfile, and unexpected runtime scope.

## Risk Assessment

The clean skeleton may coexist with user-edited documentation. Create only planned files and avoid overwriting user content without reading it first.
