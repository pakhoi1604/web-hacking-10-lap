# Lab08 - XS-Leak Redirects

## Ethical Use

Run this lab only on localhost through the provided Docker network. Do not
expose the lab ports publicly, and do not test these techniques against systems
you do not own or have explicit permission to assess.

The services are intentionally vulnerable for training. The goal is to learn how
redirect topology can leak state and how to remove that design flaw.

## Objective

Lab08 teaches an XS-Leak where a victim endpoint redirects to different
cross-origin destinations depending on the logged-in fake victim session. The
attacker cannot read the victim response body, headers, DOM, cookies, or
CORS-protected data. The attacker can only use browser-exposed signals from its
own origin.

Each checkpoint asks for three things:

1. Predict what will happen before you run it.
2. Record concrete evidence.
3. Explain what the attacker can see, what the attacker cannot see, and why
   the defense works or fails.

## Primary Runtime

Start the lab:

```bash
docker compose up --build victim redirect-targets attacker observer proxy browser
```

Host entrypoints:

- noVNC: `http://127.0.0.1:6080`
- DevTools: `http://127.0.0.1:9222/json`

Inside Docker Chromium:

- Victim UI: `https://victim.lab08.test/`
- Attacker UI: `https://attacker.evil.test/`
- Redirect targets:
  - `https://guest.lab08.test/`
  - `https://user.lab08.test/`
  - `https://admin.lab08.test/`
  - `https://landing.lab08.test/`

The observer service is Docker-network-only. It records validation events but is
not an attacker-facing origin. Observer records and debug events are validation
data, not attacker signals.

Training victim accounts:

```text
maya / maya123
alex / alex123
sam  / sam123
```

## CP1 - Redirect Topology Proof

Open noVNC, sign in to the victim UI with each training account, and inspect
where the post-login redirect chain sends the browser.

Predict first: should `maya`, `alex`, and `sam` reach the same redirect
origin?

In insecure mode, the logged-in session controls the redirect hostname. Fill
your own observation table before checking debug events or observer data:

```text
account | observed Location origin
--------|-------------------------
maya    |
alex    |
sam     |
```

The redirect-target responses show portal dashboards such as Guest Portal, User
Portal, and Admin Portal. Status, content type, cache policy, and hardening
headers are kept aligned so CP1 focuses on the redirect destination selected by
the victim session.

## CP2 - Student-Written Raw Measurement

Open the attacker UI after logging in on the victim UI. The primary attacker
workflow uses top-level popup navigation probes so the `SameSite=Lax` victim
session cookie can be sent on a safe navigation.

Predict first: which evidence should be allowed for CP2, which evidence should
be forbidden, and what a stable raw distribution would look like?

The runtime UI displays `Raw Observations Only`; it does not compute an answer,
rank probes, calculate confidence, or filter rows. Opaque probe IDs are not
semantic labels.

No synthetic noise is added before measurement. CP2 records natural
browser/runtime variance first, and filtering rules are deferred until the raw
data has been inspected.

Allowed CP2 evidence:

- `securitypolicyviolation` event status exposed to attacker-origin JavaScript.
- Popup navigation outcome such as violation message, report receipt, popup
  blocked, or timeout.
- Raw JSON fields such as `schemaVersion`, `navigation`, `cspEvent`,
  `cspReport`, and `timing`.
- Elapsed time measured by attacker-origin JavaScript.
- Repeated raw rows grouped by sample ID and opaque probe ID.

Forbidden CP2 evidence:

- `/debug/events`
- `/debug/setup`
- `/session/state`
- victim login or logout endpoints
- observer `/events`
- `/health`
- proxy logs or server logs
- HAR, DevTools Protocol, or Playwright network events
- `response.url()`, `request.redirectedFrom()`, or response header/body reads
- victim DOM, cookies, or CORS-protected data

These sources must not be used as the CP2 oracle.

All-present and all-missing probe matrices are no-signal failures. Do not infer
an answer unless the navigation audit validates exactly one stable
distinguishing probe per insecure role.

The older fetch/connect-src tool is available at `/cp2-reference` only for
comparison. It is not the primary CP2 oracle.

## CP3 - Defended Topology

Run the secure Compose overlay. In secure mode, every training account redirects
to the same common target:

```text
https://landing.lab08.test/
```

The core fix is removing secret-dependent redirect topology. Headers are
supporting mitigations; they reduce accidental exposure and make browser
behavior more predictable, but they do not fix this XS-Leak if the redirect
target still depends on secret state.

## Validation Boundaries

Debug endpoints, observer logs, generated summaries, and browser metadata are
for teaching, grading, and regression checks. They help compare attacker-visible
signals with server-side truth.

The attacker model is narrower: CP2 inference must come only from normal
attacker-origin browser behavior. If a result depends on debug data, ground
truth, Playwright network APIs, server logs, or cross-origin response reads, it
is validation evidence rather than an attacker oracle.
