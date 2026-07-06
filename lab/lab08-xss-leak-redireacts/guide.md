# Lab08 - XS-Leak Redirects

## Ethical Use

Run this lab only on localhost or inside the provided Docker network. Do not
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

The three checkpoints are:

- CP1: prove the insecure redirect topology differs by state.
- CP2: measure an attacker-origin CSP baseline without using ground truth.
- CP3: run secure mode and verify the redirect topology is unified.

## Services

When the lab is running through Docker Compose:

- Victim UI: `http://127.0.0.1:5008/`
- Attacker UI: `http://127.0.0.1:5108/`
- Redirect target origins:
  - `http://127.0.0.1:5208/`
  - `http://127.0.0.1:5308/`
  - `http://127.0.0.1:5408/`
  - `http://127.0.0.1:5508/`
- Docker-network victim origin: `http://victim.lab08.test:8080`
- Docker-network attacker origin: `http://attacker.lab08.test:8080`
- Redirect targets: `guest.lab08.test`, `user.lab08.test`,
  `admin.lab08.test`, and `landing.lab08.test`

The observer service is Docker-network-only. It records validation events but is
not an attacker-facing origin.

The lab uses different localhost ports to create different origins while
keeping cookie behavior simple for the logged-in victim model.
In this local setup the requests are same-site but cross-origin by port, which
keeps cookie behavior easy to observe without changing the XS-Leak lesson.

Docker-internal DNS aliases are used by containers and the browser runner. A
host browser does not need those names to resolve; nginx exposes the
student-facing origins on localhost ports.

Training victim accounts:

```text
maya / maya123
alex / alex123
sam  / sam123
```

## CP1 - Redirect Topology Proof

Start the insecure services, open the victim UI, and log in with each training
account. After login, inspect where the victim entrypoint sends the browser.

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

Evidence to capture:

- A redirect-chain screenshot or Burp/DevTools history showing `POST /login`
  followed by `GET /` and the resulting `Location`.
- A completed account -> observed `Location` origin table.

Explain:

- What changed between accounts.
- Why the portal content is not the CP1 proof.
- Why the `Location` origin is the useful evidence.

CP1 may use victim debug events or observer ground truth for validation after
the redirect. Those sources prove what the server did; they are not attacker
signals.

## CP2 - Raw Measurement And Noise Audit

Open the attacker UI after logging in on the victim UI. The attacker page probes
the victim entrypoint `/` with browser credentials and records only
browser-exposed attacker-origin signals.

Predict first: which evidence should be allowed for CP2, which evidence should
be forbidden, and what a stable raw distribution would look like?

The implemented baseline uses CSP `connect-src` behavior. For each opaque probe
policy, the attacker page runs a normal page JavaScript fetch with
`mode: "no-cors"` and `redirect: "follow"`, then listens for
`securitypolicyviolation` events. The UI displays `Raw Observations Only`; it
does not compute an answer, rank probes, calculate confidence, or filter rows.

No synthetic noise is added before measurement. CP2 records natural
browser/runtime variance first, and filtering rules are deferred until the raw
data has been inspected.

The browser-runner may create a compatible victim session before opening
attacker origin in the same Playwright browser context. That harness setup is
not an attacker capability.

In this local setup the browser can include the victim session cookie on the
cross-origin request because the request is same-site but cross-origin by port.
The attacker still cannot read the cross-origin response.

Allowed CP2 evidence:

- `securitypolicyviolation` event status exposed to attacker-origin JavaScript.
- Fetch resolution or rejection as observed by attacker-origin JavaScript.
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

Ground truth may be checked after the experiment in a section labeled
`Validation / not attacker-visible`. It must not be used as the CP2 oracle.

This lab uses a CSP browser policy side-effect baseline. It is not a claim that
Chrome connection-pool prioritization was reproduced.

Evidence to capture:

- The raw attacker-observed rows.
- Sample ID and opaque probe ID.
- CSP event status, fetch outcome, elapsed time, and blocked URI count.
- A grouped distribution table.
- Observed noise or variance, without dropping rows.
- A note that filtering is deferred.

Use `cp/cp2_guide.md` and `report.md` to write the reasoning after collection.

## CP3 - Defended Topology

Run the secure Compose overlay. In secure mode, every training account redirects
to the same common localhost target:

```text
http://127.0.0.1:5508/
```

The core fix is removing secret-dependent redirect topology. Headers are
supporting mitigations; they reduce accidental exposure and make browser
behavior more predictable, but they do not fix this XS-Leak if the redirect
target still depends on secret state.

Predict first: does seeing a landing page mean the defense failed?

Role-specific toy behavior is represented after the common landing design at the
victim `/role-area` endpoint. It is not encoded in the redirect target hostname.
The redirect-target dashboard can show different portal content after the
navigation completes. Secure mode still removes the leak by making the
attacker-observable redirect destination common before any portal-specific
content is reached.

Evidence to capture:

- Insecure and secure `Location` origins side by side.
- A note showing that secure mode collapses to `http://127.0.0.1:5508/`.
- Optional browser-runner output if you rerun the harness.

Explain:

- Why landing visibility is not the same as a leak.
- Why the defense is about removing secret-dependent redirect topology.
- Why headers are supporting mitigations rather than the primary fix.

## Validation Boundaries

Debug endpoints, observer logs, generated summaries, and browser metadata are
for teaching, grading, and regression checks. They help compare attacker-visible
signals with server-side truth.

The attacker model is narrower: CP2 inference must come only from normal
attacker-origin browser behavior. If a result depends on debug data, ground
truth, Playwright network APIs, server logs, or cross-origin response reads, it
is validation evidence rather than an attacker oracle.
