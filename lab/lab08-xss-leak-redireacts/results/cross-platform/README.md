# Lab08 Cross-Platform Qualification Evidence

This directory stores immutable per-host qualification bundles for the frozen
Lab08 fixture. A platform is supported only when it has a native evidence
bundle here for the same source revision, Compose contract, image digest, and
browser flags.

## Required host matrix

| Platform | Status | Evidence |
|---|---|---|
| Windows 11 amd64 | Pending external run | Not claimed |
| Ubuntu 22.04/24.04 amd64 | Pending external run | Not claimed |
| macOS Intel amd64 | Pending external run | Not claimed |
| macOS Apple Silicon arm64 | Pending external run | Not claimed |
| Arch Linux amd64 development host | Local smoke only | `archlinux-amd64-dev/` |

The Arch Linux entry is useful implementation evidence, but it is not one of
the planned supported-platform claims.

## Bundle format

Each run directory contains:

- `manifest.json`: machine-readable host, Docker, image, browser, and outcome
  metadata;
- `smoke.md`: command transcript summary and manual GUI observations.

Every failed run must be retained with a taxonomy label:

- `FIXTURE_START_FAILED`
- `BROWSER_IMAGE_UNSUPPORTED_ON_PLATFORM`
- `POPUP_PRECONDITION_FAILED`
- `UPSTREAM_POC_COMPLETED`
- `UPSTREAM_FIXED_THRESHOLD_FAILED`
- `UPSTREAM_POC_BEHAVIOR_REPRODUCED`

Do not mark an emulated run, `platform: linux/amd64` override, QEMU fallback, or
retuned PoC as a supported-platform pass.
