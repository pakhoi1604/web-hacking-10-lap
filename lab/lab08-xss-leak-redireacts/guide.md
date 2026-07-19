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

## CP2 - Feasibility Failure Record

CP2 does not teach a working exploit or role-inference procedure in the current
lab. It records why two candidate browser-side measurements were rejected,
without turning validation data into an attacker oracle.

Job019 rejected the CSP `form-action` popup probe as a CP2 oracle. Its repeated
all-violation result is retained only as a negative-control observation; it
does not distinguish the redirect target or logged-in role.

Job020 then tested the source-aligned prerequisite: whether an attacker-owned
separator iframe could stall while a bounded pool of HTTP/1.1 holds was active.
The CP2a calibration failed: no blocker count from 16 through 320, with three
samples per count and a 350 ms stall window, produced the required pending
separator navigation. Consequently CP2b ordering control and CP2c redirect
inference are not implemented or claimed.

The exact CP2a command and results are:

```bash
RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner
```

- Human-readable result: `results/pool-calibration/summary.md`
- Machine-readable result: `results/pool-calibration/result.json`
- Research record: `context/research/job020/job020.md`

The recorded decision is `capacity-calibration-failed`. Do not infer a role,
rank probes, or treat a timeout, CSP event, popup outcome, or server-side
correlation as CP2 evidence.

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

These sources must not be used as a CP2 oracle. The older fetch/connect-src
tool at `/cp2-reference` and the CSP popup implementation are comparison or
negative-control material only; neither is a valid role-inference method.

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

The attacker model remains narrower: a future CP2 method would have to use only
normal attacker-origin browser behavior. Debug data, ground truth, Playwright
network APIs, server logs, and cross-origin response reads are validation
evidence, never an attacker oracle.
