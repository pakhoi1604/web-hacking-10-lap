# Legacy Lab08 CP2 — Archived Implementation

## What is archived

This directory preserves the complete Lab08 implementation as of 2026-07-21, prior to the reference-first rebuild.

### Contents

- `repo-snapshot/` — Complete runnable snapshot of `lab/lab08-xss-leak-redireacts/` preserving full relative topology. Includes both the legacy HTTPS topology and the paper-140-http direct-HTTP topology.
- `results/paper-140-http/` — Raw trial outputs from the paper-140-http reproduction attempts.
- `manifest.json` — Complete metadata: git commit, browser version, test output, evidence classification.
- `checksums.txt` — SHA-256 of every archived file.
- `tracked-files.txt` — `git ls-files` output at freeze time.

## Why archived

The current implementation uses a synthetic 300ms target-header hold absent from the original paper. The redirect trial admits low-clock before target-vs-probe socket decision is formed. Existing diagnostics and teaching code are too entangled. The rewrite separates source-faithful reproduction from educational architecture.

## Evidence classification

All results are classified as `mechanism-diagnostic` — they are valuable for understanding connection-pool behavior but do not constitute paper-faithful reproduction.

| Result Set | Status | Classification |
|---|---|---|
| Direct amplifier (paper-140-http) | `direct-amplifier-pass` | Primitive reproduced under 300ms hold |
| Redirect header hold | `insufficient-samples` | Choreography miss on user/app |
| Pool calibration | `capacity-calibration-failed` | No stable transition 16-320 blockers |
| Phase 5 harness | `PASS` | CSP side-effect baseline only |

## How to run legacy

From repository root:

```bash
cd deprecated/legacy-cp2/repo-snapshot/lab/lab08-xss-leak-redireacts
docker compose --profile runner up --build --abort-on-container-exit
```

Note: This may require the same Docker engine and Chromium version recorded in manifest.json.
