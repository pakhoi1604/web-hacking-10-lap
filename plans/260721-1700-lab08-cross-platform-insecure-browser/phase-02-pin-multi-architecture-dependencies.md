---
phase: 2
title: "Pin multi-architecture dependencies"
status: completed
priority: P1
dependencies: [1]
---

# Phase 2: Pin multi-architecture dependencies

## Overview

Lock reproducible dependencies before application work: a prebuilt Chromium desktop image that runs natively on amd64 and arm64, CoreDNS, and Node base images. The lock is evidence-backed, never `latest` or an architecture-specific digest.

## Requirements

- Functional: record image tag, multi-architecture manifest digest, expected platform set, Chromium version, and Node/CoreDNS digests.
- Non-functional: do not create or maintain a browser Dockerfile; no automatic image update path.

## Architecture

`browser` references `lscr.io/linuxserver/chromium:<version>@sha256:<multiarch-manifest>`. Docker chooses the native child image for the host architecture. A fresh browser container owns its profile; it has no bind-mounted host state, devices, Docker socket, or privileged mode.

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/contracts/lab.json`
- Create: `lab/lab08-xss-leak-redireacts/contracts/images.json`
- Modify: `lab/lab08-xss-leak-redireacts/docker-compose.yml`
- Create: `lab/lab08-xss-leak-redireacts/tests/image-contract.test.js`

## Implementation Steps

1. Inspect registry manifest metadata for a versioned LinuxServer Chromium tag that declares both `linux/amd64` and `linux/arm64`; record the manifest digest, not a platform child digest.
2. Pin CoreDNS and the Node application base images by version and digest, and record image provenance in `images.json`.
3. Define `CHROME_CLI` once: start at `http://auth.victim.test/lab`; disable QUIC, first-run traffic, background networking, and component updates; reject scheduler overrides, proxying, resolver rules, extensions, and popup-blocker overrides.
4. Configure browser portability constraints: `shm_size: 2gb`, no GPU/device/profile mounts, no host networking, and a fresh container profile.
5. Add static tests for digest pins, both target architectures, prohibited browser build/configuration, and no `latest` tag.

## Success Criteria

- [x] All production images are version and digest pinned.
- [x] Browser digest is verified to be a multi-architecture manifest with amd64 and arm64 children.
- [x] Browser version and image architecture are captured in the experiment manifest.
- [x] No repository browser build file remains active.

## Implementation Notes

- Pinned `lscr.io/linuxserver/chromium:version-11e602ae` to manifest index digest `sha256:9c02377ec07e76c02fe95cb3857981775a94428cfb79d110513815ca46ea0c79`.
- Recorded browser child digests for `linux/amd64` and `linux/arm64`.
- Pinned `node:22.11.0-bookworm-slim` and `coredns/coredns:1.12.0` by manifest digest.
- Added `tests/image-contract.test.js` for digest pins, platform expectations, portable browser constraints, and prohibited Chrome flags.
- Image architecture support is captured in `contracts/images.json`.
- Exact runtime version is captured in `contracts/images.json`: `Chromium 150.0.7871.124 built on Debian GNU/Linux 13 (trixie)`.

## Risk Assessment

Registry support alone does not prove a usable GUI or stable experiment. Phase 7 must produce native smoke evidence; QEMU is not an acceptance substitute.
