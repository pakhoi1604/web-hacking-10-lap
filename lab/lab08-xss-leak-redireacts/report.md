# Lab08 Report

Current status: fixture architecture through phase 6 is implemented locally.
Phase 7 has the evidence format and one local Arch Linux amd64 smoke bundle,
but supported-platform qualification is still pending for the target matrix.

Implemented:

- pinned multi-architecture LinuxServer Chromium image;
- victim role-dependent redirect contract;
- attacker redirect-host PoC contract;
- authoritative Docker-only DNS;
- host-facing browser GUI boundary at `https://127.0.0.1:3001/`;
- static contract tests.

Verified locally:

- `npm test` passes;
- `docker compose config` passes;
- `docker compose up -d --build --force-recreate` starts the four scoped
  services;
- victim, attacker, and DNS healthchecks pass;
- browser GUI is published as `127.0.0.1:3001->3001/tcp`;
- container DNS resolves lab hostnames and refuses unrelated public names.

Phase 7 local evidence:

- `results/cross-platform/README.md` defines the evidence bundle and taxonomy;
- `results/cross-platform/archlinux-amd64-dev/manifest.json` records host,
  Docker, image, browser, fixture, DNS, session, holder-capacity, and taxonomy
  data;
- `results/cross-platform/archlinux-amd64-dev/smoke.md` records the local smoke
  transcript summary;
- this Arch Linux amd64 run is development evidence only and is not a claim for
  Windows 11, Ubuntu 22.04/24.04, macOS Intel, or macOS Apple Silicon.

No behavioral XS-Leak reproduction is claimed yet. A failed fixed-threshold run
must be reported as `UPSTREAM_FIXED_THRESHOLD_FAILED`, not reframed as success.
