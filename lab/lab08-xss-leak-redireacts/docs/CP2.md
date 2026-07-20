# CP2 - Evidence Status

CP2 is not a working exploitation checkpoint in the current Lab08 release. No
attacker-visible oracle has been validated for inferring the victim redirect
role, so students must not attempt or report role inference.

Job019 rejected the CSP `form-action` popup behavior as an oracle: repeated
all-violation results are a negative control, not a distinguishing signal.
Job020's original 16--320 calibration is retained as a bounded historical
negative result. Later Chromium 149 measurements established a different
fact: 256 holds were consistently admitted, 512 consistently saturated, and
320/384 were mixed across fresh sessions. That is variable post-publication
capacity, not a fixed threshold suitable for the paper's `L-1 + 1` sequence.

The Chromium 136 HTTPS/reverse-proxy smoke is **inconclusive**. Its original
`aaa`/`zzz` oracle direction was inverted and it did not prove that redirect
and comparator were simultaneously stalled at equal priority. It must not be
reported as a browser non-reproduction. CP2b is now pending a separate
source-faithful `paper-140-http` profile; CP2c remains blocked.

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

## Recorded Capacity Evidence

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

The original pinned run swept 16--320 blockers in steps of 16, with three
samples per count and a pre-registered 350 ms stall window. It returned
`capacity-calibration-failed`. That result does not settle the later Chromium
149 adaptive search, which found 256 admitted, 512 saturated, and mixed
midpoints. Record the 149 outcome as `dynamic-or-inconclusive`, not as an
exact capacity or as CP2b ordering evidence.

The next CP2b experiment is not this HTTPS command. It is the isolated
`paper-140-http` plan: Playwright 1.55.1 / Chromium 140.0.7339.186, direct
HTTP/1.1 port 80, 255 sequential blockers plus one transient blocker, a
DOM-click popup/opener, and an iframe comparator. It must prove co-stall and
`VeryHigh` priority through validation-only NetLog/CDP before timing can be
called an ordering result.

For the comparator `ajjjjjjj`, the required lexical controls are:

```text
aaa < admin < ajjjjjjj < app < zzz
aaa control: fast comparator
zzz control: slow comparator
admin role: slow comparator
app/user role: fast comparator
```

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
The historical results preserve the laboratory boundary: browser version,
protocol behavior, and raw measurements must support a claim before the lab
teaches it. A fast result in both arms is a choreography miss unless validation
proves the intended competing navigations co-stalled with equal priority.

Read the supporting records before proposing a new, reviewed experiment design:

- `context/research/job019/job019.md`
- `context/research/job020/job020.md`
- `context/research/job020/validation.md`
- `plans/260719-1530-lab08-fixed-threshold/results/threshold-stability.md`
- `plans/260720-0900-lab08-paper-140-http-reproduction/plan.md`

## Evidence

Capture the command, the result decision, the bounded range, and both result
paths. Do not create a role-classification table from any CSP, popup, timeout,
or validation-only data.

## Explain

Write a short note answering:

- Why the CSP popup result is a negative control rather than an oracle.
- Why Chromium 149's variable capacity is a modern negative-control finding.
- Why the Chromium 136 HTTPS/proxy result is inconclusive rather than a
  lexical-ordering failure.
- Why CP2c remains blocked until the paper-140-http CP2b gate passes.
- Why ground truth is not allowed to turn a failed measurement into inference.
