---
title: "Chromium connection-pool reproduction gap"
status: complete
created: "2026-07-19T14:19:00+07:00"
scope: "Lab08 CP2a feasibility failure"
---

# Chromium Connection-Pool Reproduction Gap

## Contents

1. [Conclusion](#conclusion)
2. [What the original PoC actually requires](#what-the-original-poc-actually-requires)
3. [Why Lab08 did not reproduce it](#why-lab08-did-not-reproduce-it)
4. [Is Chromium 149 the wrong version?](#is-chromium-149-the-wrong-version)
5. [Recommended next experiment](#recommended-next-experiment)
6. [Sources](#sources)
7. [Unresolved questions](#unresolved-questions)

## Conclusion

The Lab08 result does **not** show that Abello's redirect-host XS-Leak is
invalid. It shows that Lab08 CP2a did not create the prerequisite condition: a
known, exhausted, shared TCP pool with one controlled available slot.

There are two concrete reproduction gaps:

1. Lab08 stopped at 320 blockers and saw no transition. Chromium has an
   upstream 2025 change for the reported connection-pool exhaustion issue whose
   change description raises the TCP global-pool test bound to 2048. This makes
   the 16--320 sweep too small a plausible explanation, but not a proven
   release-specific diagnosis.
2. The original redirect oracle is a socket choreography, not a simple
   “holds then separator iframe” capacity test. It repeatedly releases and
   immediately reoccupies the final slot to leave the victim redirect and the
   attacker iframe competing in the same scheduler window.

Therefore the correct next step is a new, reviewed **capacity-characterisation
plan**, not CP2b/CP2c and not an arbitrary larger production sweep.

## What the Original PoC Actually Requires

The original redirect demonstration sets `SOCKETLIMIT = 255`, fills the pool
with long-lived requests to distinct attacker-controlled hosts, and keeps a
separate controllable final blocker. For each measurement it:

```text
fill pool except final slot
occupy final slot
start authenticated victim navigation
release + immediately reoccupy final slot
start same-priority attacker iframe comparator
release + immediately reoccupy final slot
start lexically-lower delayed iframe (clock)
release + immediately reoccupy final slot
measure whether comparator stalls
```

The comparison works only if the pending redirect and comparator are genuinely
competing for that released socket. The article states that a redirect
navigation is `VeryHigh` priority and therefore uses a frame navigation for the
comparator. Its order oracle is Chrome's same-priority ordering by port,
scheme, then lexicographic hostname. It uses `ajj` between `admin` and `app`.

This is more stringent than proving that an arbitrary independent iframe is
late while a batch of holds is alive.

## Why Lab08 Did Not Reproduce It

| Requirement | Original PoC | Lab08 CP2a result | Consequence |
|---|---|---|---|
| Pool limit reached | Assumes 255 on its tested runtime | 16--320 tested; no stall transition | No empirical capacity `L` established |
| Final-slot choreography | Release/re-block around each pending navigation | Calibration only allocated holds then observed separator | Does not exercise the redirect ordering race |
| Hold verification | The exploit assumes the pool is full | Aggregate server counters, cleanup check | Need per-trial concurrent-active peak and acquisition evidence |
| Comparator | Same-priority frame navigation during race | Attacker-owned separator iframe | Appropriate for capacity calibration, but insufficient for the original oracle |

The Lab08 runtime accepted 10,080 holds across 60 trials and cleaned them all
up, yet no separator was pending before release. That is a valid negative
result, but it is not evidence that the pool was full at any point.

## Is Chromium 149 the Wrong Version?

**Answer: possibly, but not proven.**

The primary article was published in September 2025, labels the technique as
Chromium-only, and gives no exact Chrome/Chromium build or compatibility range.
PortSwigger's 2026 review likewise describes the attack as using Chrome's
connection-pool prioritisation, while explicitly noting that a Chrome patch
could change the algorithm.

There is stronger version-related evidence than the prior Lab08 note recorded:

- Chromium issue `415691664`, titled “Connection Pool Exhaustion Attack,” is
  marked **Fixed**.
- A linked Chromium commit dated 18 June 2025, “TCP Connection Pool: Fix
  dynamic pool size gating,” says the global maximum was raised to 2048 for
  testing and references that issue.

This supports the hypothesis that a current runtime can have a materially
different pool limit/behaviour from the 255-socket assumption. It does **not**
by itself prove that Chromium `149.0.7827.55` uses 2048 for this exact request
class, nor that the ordering algorithm was removed. The primary article's own
255-value after that change is a conflicting data point. Only a local
validation experiment can resolve it.

The 2023 Pool-Party paper reinforces the general rule: a resource-pool attack
needs a limited and unpartitioned pool, cross-site visibility of exhaustion,
unrestricted consumption before exhaustion, and controlled release. Any one
missing property invalidates the channel.

## Recommended Next Experiment

Create a separate feasibility plan with these acceptance criteria:

1. **Measure the local limit first.** Run a bounded, resource-capped geometric
   search (for example 128 → 256 → 512 → 1024 → 2048) with an explicit maximum
   decided before execution. Do not run this on public infrastructure.
2. **Record concurrent state per trial.** Add validation-only snapshots for
   active holds, accepted holds, connection open/close, and the exact moment
   the comparator starts. Retain attacker-visible timing as the sole oracle.
3. **Separate request classes.** Test `fetch` holds plus an iframe comparator,
   then the original final-slot release/re-block sequence using attacker-owned
   synthetic navigations only. Do not involve victim state yet.
4. **Compare pinned builds.** Test the current 149 build and one historically
   pinned Chromium build chosen and recorded before execution. Treat a build as
   an experimental variable, never a fallback claim.
5. **Fail closed.** Continue to CP2b only if a repeated transition is observed
   and the controlled-slot trial stalls as predicted. Otherwise retain CP2 as
   a documented non-reproduction.

This plan should include memory/CPU caps, timeout and cleanup limits, and a
small enough maximum to avoid turning the educational local lab into a
resource-exhaustion tool.

## Sources

- [Salvatore Abello, “XSS-Leak: Leaking Cross-Origin Redirects”](https://blog.babelo.xyz/posts/cross-site-subdomain-leak/) — original redirect PoC, scheduler ordering, 255-socket assumption, and Chromium-only limitation.
- [PortSwigger, “Top 10 Web Hacking Techniques of 2025”](https://portswigger.net/research/top-10-web-hacking-techniques-of-2025) — independent description of the attack as a Chrome connection-pool prioritisation oracle and warning that a patch could affect it.
- [Chromium issue 415691664, “Connection Pool Exhaustion Attack”](https://issues.chromium.org/issues/415691664) — reported issue marked Fixed.
- [Chromium commit a389b82063be, “TCP Connection Pool: Fix dynamic pool size gating”](https://chromium.googlesource.com/chromium/src/+/a389b82063be4d22bcdc6d2bed5424eb726e4fc9) — June 2025 pool-gating change referencing the issue.
- [XS-Leaks Wiki, “Connection Pool”](https://xsleaks.dev/docs/attacks/timing-attacks/connection-pool/) — classic 255/256 technique and its assumptions.
- [Snyder et al., “Pool-Party: Exploiting Browser Resource Pools for Web Tracking”](https://www.usenix.org/system/files/sec23fall-prepub-238-snyder.pdf) — formal conditions for exploiting a shared resource pool.
- [Jorian Woltjer XS-Leaks notes](https://book.jorianwoltjer.com/web/client-side/xs-leaks?utm_source=chatgpt.com) — provided related reading; the page could not be retrieved by the research client, so it was not used as factual evidence.

## Unresolved Questions

- What is the effective concurrent TCP-pool limit for Chromium `149.0.7827.55`
  with Lab08's H1-over-TLS direct gateway?
- Does the pool used by cross-site `fetch` holds share capacity with the
  attacker iframe navigation in this launch profile?
- Does the original release/re-block sequence create a reproducible synthetic
  ordering result before any victim redirect is added?
