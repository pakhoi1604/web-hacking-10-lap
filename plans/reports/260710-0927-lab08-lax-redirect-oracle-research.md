# Research Report: Lab08 SameSite=Lax Redirect Oracle

## Executive Summary

Most feasible solution: keep `SameSite=Lax` and keep a top-level safe navigation primitive, but make CP2 explicitly follow the documented XS-Leaks `form-action` redirect oracle and validate it as a Chromium-only oracle. Do not switch to `SameSite=None` unless the Chromium validation still fails after fixing the probe shape and session preconditions.

The user's intuition is mostly correct: the redirect leak technique is not fundamentally "about cookies". The leak is about browser-observable side effects from a state-dependent redirect. Cookies only matter when the private state is login/session state. In this lab, the role is stored in `lab08_session`, so the first navigation to victim must carry that cookie. `SameSite=Lax` allows cookies on cross-site top-level safe navigations, so a GET form/popup navigation is still compatible with the desired model.

Current Lab08 output with all probes showing `csp-violation-before-navigation` is not a valid oracle. It means the probe does not distinguish redirect destinations. Treat current output as a failed measurement, not expected data.

## Research Methodology

- Timestamp: 2026-07-10 09:27 Asia/Ho_Chi_Minh.
- Sources consulted: XS-Leaks Wiki, MDN Set-Cookie, academic COSI/XS-Leaks papers through search snippets, current Lab08 code.
- Key search terms:
  - `XS-Leaks navigation form-action SameSite Lax redirects`
  - `CSP form-action redirect SameSite Lax`
  - `connection pool XS-Leak redirects Chrome`
  - `SameSite Lax top-level navigation cookies`

## Key Findings

### 1. XS-Leaks model

XS-Leaks are side-channel attacks. The attacker cannot read cross-origin responses, but can trigger cross-origin interactions and observe browser side effects.

XS-Leaks Wiki defines oracles as usually binary answers visible to the attacker. A good lab oracle must expose one bit or small category per probe without reading server logs, response body, protected headers, HAR, or DevTools network data.

### 2. SameSite=Lax is compatible with top-level GET navigation

`SameSite=Lax` blocks most cross-site subrequests, but allows cookies on cross-site top-level navigations using safe methods. XS-Leaks Wiki also states that `Lax` allows cookies for cross-site top-level navigations and that `window.open` can preserve a window reference.

Implication for Lab08:

- `fetch()` is wrong as primary when session depends on a `Lax` cookie.
- top-level GET form or popup navigation is the correct primary trigger.
- cookie is a precondition for login-state redirect, not the leak channel.

### 3. Documented solution: CSP `form-action` redirect oracle

XS-Leaks Wiki "Navigations -> Cross-Origin Redirects -> CSP Violations" documents this exact situation:

- `fetch + connect-src` can detect redirect destination, but fails for `SameSite=Lax` because fetch is not top-level navigation.
- For `SameSite=Lax`, attacker can use `form-action` and GET form submission because it counts as top-level navigation.
- Chromium-based browsers can enforce/report redirect after form submission.
- Firefox is explicitly noted as not viable for this `form-action` redirect behavior.

This is the best-aligned solution for the lab's original learning goal.

### 4. Current Lab08 data proves current probe is broken

Expected successful shape for role `user`:

| Probe | Allowed target | Expected signal |
|---|---|---|
| probe-a | guest | violation |
| probe-b | user | no violation / navigation completed |
| probe-c | admin | violation |
| probe-d | landing | violation |

Current shape:

| Probe | Signal |
|---|---|
| probe-a | violation |
| probe-b | violation |
| probe-c | violation |
| probe-d | violation |

This has zero useful entropy. It cannot infer role.

Likely causes:

1. session cookie not sent to victim, so victim does not take the role-dependent branch;
2. lab running in secure/collapsed mode unexpectedly;
3. CSP `form-action` probe shape diverges from documented pattern;
4. Chromium reports blocked URI as initial action, so raw table is misleading unless ground-truth validation confirms final redirect target;
5. current code closes popup immediately on first violation and may miss report/secondary signal.

## Comparative Analysis

| Option | Keeps `SameSite=Lax` | Realistic | Lab complexity | Signal quality | Recommendation |
|---|---:|---:|---:|---:|---|
| CSP `form-action` top-level GET | yes | high | medium | high if Chromium behavior validates | Primary |
| Navigation max-redirect count | yes | medium | medium | medium | fallback spike only |
| Client/server URL inflation | yes | medium-low | high | browser/version fragile | avoid unless needed |
| Connection pool timing | yes | high for original research flavor | high | likely fragile in modern Chromium due partitioning/coalescing | research appendix, not primary |
| `SameSite=None; Secure` + `fetch/connect-src` | no | lower | low | high | optional comparison only |

## Recommendation

Use CSP `form-action` as the primary CP2 oracle, but implement it as a validated Chromium-only primitive with a strict acceptance gate.

### Required design

1. Browser remains pinned Chromium in Docker.
2. Victim session cookie remains:

```http
Set-Cookie: lab08_session=...; Path=/; HttpOnly; Secure; SameSite=Lax
```

3. Attacker opens a popup probe page.
4. Probe page submits a GET form to the victim entrypoint.
5. Victim redirects based on private role:

```text
guest -> https://guest.lab08.test/landing
user  -> https://user.lab08.test/landing
admin -> https://admin.lab08.test/landing
```

6. Each probe sets CSP `form-action` so only one candidate final destination is permitted.
7. The student records only raw rows: probe id, CSP event present/missing, elapsed time, violation count, popup opened, report count.
8. Ground truth is checked separately by browser-runner/observer, not by attacker UI.

### Acceptance criteria

For each logged-in role and 10+ samples:

```text
exactly one candidate probe differs from the others
the differing probe matches victim role
secure mode collapses or destroys the oracle
all-probes-present is failure
all-probes-missing is failure
```

### Validation matrix

Run these cases before shipping:

| Case | Expected |
|---|---|
| logged in as guest | probe-a differs |
| logged in as user | probe-b differs |
| logged in as admin | probe-c differs |
| logged out | no role inference; should be marked invalid precondition |
| secure mode | no role-specific probe; oracle gone or landing-only baseline |

## Implementation Plan

### Step 1. Add explicit precondition check

Do not let CP2 run silently when session is absent. Add a same-site/top-level victim check in the Docker Chrome workflow:

- human workflow: user opens victim tab and confirms signed-in account;
- runner workflow: login via victim, then run attacker page.

Attacker UI must not read victim session; it can only tell user to sign in. Browser-runner can validate separately.

### Step 2. Add failing-state detector

If a run returns all probes with same result, mark:

```text
oracle_result = no-signal
reason = all-probes-present OR all-probes-missing
```

This prevents students from inventing inference from noise.

### Step 3. Rework probe result semantics

Current labels are too optimistic. Use:

```text
csp_event: present | missing
navigation_outcome: blocked-by-csp | timeout-or-navigated | popup-blocked
oracle_row_status: raw-only
```

Do not call it role inference in student UI.

### Step 4. Add runner validation

Browser-runner should inspect raw attacker observations plus separate observer ground truth and fail unless exactly one candidate differs.

Pseudo-rule:

```js
const present = rows.filter(r => r.cspEventStatus === "present");
const missing = rows.filter(r => r.cspEventStatus === "missing");

if (present.length === 4 || missing.length === 4) fail("no signal");
if (missing.length !== 1) fail("ambiguous signal");
if (missing[0].probeId !== expectedProbeForRole) fail("wrong signal");
```

Depending on final Chromium behavior, invert `present/missing` if validated outcome shows "allowed candidate has present". The acceptance criterion is "exactly one differs", not a hard-coded sign before validation.

### Step 5. Keep fallback optional

If fixed `form-action` still fails in pinned Chromium:

1. Document the failure.
2. Keep `SameSite=Lax`.
3. Switch CP2 primary to "failed realistic oracle investigation".
4. Move `SameSite=None + fetch/connect-src` to CP2 optional comparison.

Do not silently downgrade the main lab to `SameSite=None`.

## Why not connection pool as primary?

Connection-pool timing is closer to the "Chrome connection-pool prioritization" flavor, but it is a bad primary lab target:

- high browser-version fragility;
- modern network isolation/partitioning can break reuse assumptions;
- HTTPS proxy, SAN certs, HTTP/2 coalescing, and Docker routing can destroy or blur the signal;
- students will spend more time debugging browser internals than learning redirect XS-Leak root cause.

It can be a research appendix or advanced extension, not the base CP2.

## Final Decision

Primary solution:

```text
SameSite=Lax + Chromium-pinned top-level GET form navigation + CSP form-action redirect oracle + strict no-signal validation.
```

Fallback:

```text
SameSite=None; Secure + fetch/connect-src only as optional comparison.
```

Defense:

```text
redirect topology collapse remains CP3 core fix.
```

## Resources & References

- XS-Leaks Wiki, "Introduction", https://xsleaks.dev/
- XS-Leaks Wiki, "Navigations", https://xsleaks.dev/docs/attacks/navigations/
- XS-Leaks Wiki, "Connection Pool", https://xsleaks.dev/docs/attacks/timing-attacks/connection-pool/
- XS-Leaks Wiki, "SameSite Cookies", https://xsleaks.dev/docs/defenses/opt-in/same-site-cookies/
- XS-Leaks Wiki, "Fetch Metadata", https://xsleaks.dev/docs/defenses/opt-in/fetch-metadata/
- MDN, "Set-Cookie header", https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
- Sudhodanan, Khodayari, Caballero, "Cross-Origin State Inference (COSI) Attacks", https://arxiv.org/abs/1908.02204

## Unresolved Questions

- Why exactly does current Chromium run report `blockedURI = https://victim.lab08.test/?` for all probes even when victim and candidate are both in `form-action`? Needs runner validation with observer ground truth.
- Does pinned Chromium 149 still enforce redirected form target in the way XS-Leaks Wiki documents? Must test locally.
- Is HTTP/2 enabled anywhere in proxy path? If yes, disable for CP2 validation to reduce connection/coalescing variables.

