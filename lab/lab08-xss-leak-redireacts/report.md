# Lab08 Report

Current status: phase 1 and phase 2 contract work complete.

Implemented artifacts:

- `contracts/lab.json` records the clean-skeleton baseline and immutable
  insecure-only fixture contract.
- `contracts/images.json` records pinned image tags, manifest digests, and
  expected `linux/amd64` plus `linux/arm64` support.
- `docker-compose.yml` defines the pinned browser and DNS image contract with
  only `127.0.0.1:3001` published by the browser service.
- `tests/*.test.js` provide static regression checks for the phase 1–2
  contracts.

No behavioral XS-Leak result is claimed yet. Victim, attacker, Compose DNS
routing, and runtime smoke evidence are later-phase work.
