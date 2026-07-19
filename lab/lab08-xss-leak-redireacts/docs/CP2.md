# CP2 - Feasibility Failure Record

CP2 is not a working exploitation checkpoint in the current Lab08 release. No
attacker-visible oracle has been validated for inferring the victim redirect
role, so students must not attempt or report role inference.

Job019 rejected the CSP `form-action` popup behavior as an oracle: repeated
all-violation results are a negative control, not a distinguishing signal.
Job020 then tested the first source-aligned connection-pool prerequisite and
failed to establish capacity. CP2b ordering control and CP2c blind redirect
inference are therefore not implemented or claimed.

## Predict

Before reviewing the evidence, predict which measurement precondition must be
true before a connection-pool technique could be evaluated. Compare that
prediction with the recorded failed calibration; do not predict a role or probe
mapping.

## Run

Start the primary insecure services:

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose up --build victim redirect-targets attacker observer proxy browser
```

Open noVNC:

```text
http://127.0.0.1:6080
```

Inside Docker Chromium, log in to:

```text
https://victim.lab08.test/
```

Then open:

```text
https://attacker.evil.test/
```

## Recorded CP2a Calibration

Job020 allocated cache-busted, long-lived HTTP/1.1 holds across unique
attacker-owned pool hostnames, then measured only whether an independent
attacker-owned separator iframe remained pending before the holds were
released. Server accounting was validation-only.

Run the recorded bounded calibration only to reproduce its failure record:

```bash
RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner
```

Inspect:

- `results/pool-calibration/summary.md`
- `results/pool-calibration/result.json`

The pinned run swept 16--320 blockers in steps of 16, with three samples per
count and a pre-registered 350 ms stall window. It returned
`capacity-calibration-failed`: no count left the separator iframe pending before
release. This blocks CP2b ordering control and CP2c role inference.

The attacker must not use:

- victim login or logout endpoints
- victim state setup endpoints
- victim `/debug/events`
- observer `/events`
- victim `/health`
- proxy logs or server logs
- HAR, DevTools Protocol, or Playwright network events
- `response.url()` or `request.redirectedFrom()`
- cross-origin body, header, DOM, cookie, or CORS-protected data

Ground truth may be checked after the calibration only in a section labeled
`Validation / not attacker-visible`. It does not create a CP2 oracle.

## Historical Comparisons

The older fetch/connect-src comparison remains available at:

```text
https://attacker.evil.test/cp2-reference
```

That mode is historical comparison material only; it is not an oracle for the
`SameSite=Lax` design and must not be used for role inference.

For a natural-noise audit of the older fetch comparison:

```bash
RUNNER_MODE=fetch-audit SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner
```

## Research Fidelity

The CSP `form-action` popup probe was not the source-aligned connection-pool
technique. Job019 rejected its all-violation result as a primary CP2 oracle.
Job020 tested the connection-pool capacity prerequisite in pinned Chromium and
failed honestly. These findings preserve the laboratory boundary: browser
version, protocol behavior, and raw measurements must support a claim before
the lab teaches it.

Read the supporting records before proposing a new, reviewed experiment design:

- `context/research/job019/job019.md`
- `context/research/job020/job020.md`
- `context/research/job020/validation.md`

## Evidence

Capture the command, the result decision, the bounded range, and both result
paths. Do not create a role-classification table from any CSP, popup, timeout,
or validation-only data.

## Explain

Write a short note answering:

- Why the CSP popup result is a negative control rather than an oracle.
- Which CP2a capacity condition failed and over what bounded range.
- Why that failure blocks CP2b and CP2c.
- Why ground truth is not allowed to turn a failed measurement into inference.
