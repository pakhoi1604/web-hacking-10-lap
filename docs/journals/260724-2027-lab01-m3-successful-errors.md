---
title: "Lab01 M3 — Successful Errors (Blind SSTI) regression gate"
date: "2026-07-24"
plan: "lab/lab01-successful-errors/plans/260724-1922-lab01-m3-regression"
---

# Lab01 M3 — Successful Errors (Blind SSTI)

## Context

Raised lab01 from M2 → M3 by mirroring lab07's pattern: a one-command differential
regression gate proving the "successful errors" primitive leaks flag data on the
insecure victim and is absent on the secure defense, plus `node --test` unit
coverage and a pinned environment.

## What shipped

- `tests/payloads.mjs` — SSTI/RCE/fingerprint/filter-bypass payload catalog with
  distinct leak markers (`FLAG{SSTI_BASIC`, `FLAG{RCE_0wn3d`, ...).
- `tests/exfil-replay.mjs` — exploit runner; leak = HTTP 500 **and** marker in body;
  writes `evidence/<target>/summary.json` with verdicts + ISO timestamp.
- `tests/regression.mjs` — M3 gate: victim (expect leak) then defense (expect none),
  reads verdict from summary with a `timestamp >= runStart` freshness guard, writes
  `evidence/regression/summary.json`, exits non-zero on mismatch.
- `tests/exfil-replay.test.mjs` — 12 tests: mock-server detector behavior + static
  assertions (nginx pin, ports, no `tester`, flag paths, defense has no `str(e)`).
- `script.sh` — up/down/reset (+ -secure variants)/run/run-secure/regress/check.
- Docs: `reproducibility.md`, `glossary.md`, `setup-lab-env.md`, `docs/CP1.md`, `docs/CP2.md`.

## Fixes uncovered along the way

- **Broken secure compose**: removed the `tester` service that built a nonexistent
  `./tests` dir (blocked `--profile test`).
- **Non-portable nginx logging**: the host bind-mount `./infra/logs:/var/log/nginx`
  root-squashed on this ACL mount → nginx crash-looped ("permission denied"). Moved
  logs to tmpfs; removed the now-dead committed `infra/logs/*.log`. This was the real
  blocker to any reproducible run.
- **Env pinning**: `nginx:alpine` → `nginx:1.27-alpine`; Dockerfiles now install the
  already-pinned `requirements.txt` (flask==3.1.0) instead of `pip install flask`.
- **Doc drift**: victim index said `/tmp/flag_rce.txt`; real path is `/flag_rce.txt`.

## Verification

- `./script.sh regress` → `evidence/regression/summary.json` `pass:true`, exit 0
  (insecure `errorLeaked:true`, secure `errorLeaked:false`).
- `./script.sh check` → both compose configs valid + 12/12 unit tests.
- code-reviewer: no Critical/High; detector cannot false-positive (defense is
  flag-free and never echoes `str(e)`); freshness guard fails safe. Applied its one
  Low note (surface runner stderr in the gate).

## Interesting detail

`fetch()` (undici) re-encodes `'` → `%27` on the wire even though
`encodeURIComponent` leaves it literal — which is why the fingerprint mock matches
`7%2F%270%27` and Flask still decodes `{{ 7/'0' }}`. Traced empirically when the
`engineLeaked` verdict first looked impossible.

## Open items

- The academic writeup `docs/thesis/content/04-chuong1-successful-errors.tex` /
  `docs/Lab01/` is not updated — separate, user-directed task.
- CI workflow intentionally skipped (lab07, the M3 reference, has none); M3 is met by
  the local gate. Add later if desired.
