# CP2 - Raw Measurement And Noise Audit

CP2 measures whether an attacker-origin page can collect browser-exposed
side-channel rows from the victim entrypoint `/`. The runtime page is a
measurement tool only. It does not infer the answer, rank candidates, calculate
confidence, or filter rows.

No synthetic noise is added before measurement. This checkpoint records natural
browser/runtime variance first; filtering rules are deferred until after the raw
data has been inspected.

## Predict

Before you run the attacker page, classify which evidence should be allowed and
which evidence should be forbidden. Also predict what a stable raw distribution
would look like if one opaque probe corresponds to the victim's first redirect
target.

## Run

Start the insecure services:

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose up --build victim redirect-targets attacker observer proxy
```

Open the victim UI first and log in with one training account:

```text
http://127.0.0.1:5008/
```

Available accounts:

```text
maya / maya123
alex / alex123
sam  / sam123
```

Then open the attacker UI and run repeated raw measurements:

```text
http://127.0.0.1:5108/
```

The attacker page shows `Raw Observations Only`. It uses opaque probe IDs such
as `probe-a`, `probe-b`, `probe-c`, and `probe-d`; those IDs are not semantic
labels.

For a larger noise audit, use the harness:

```bash
PHASE=phase8 SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner
```

Phase 8 writes raw attacker rows under `results/phase8/raw/attacker-observed/`
and validation-only diagnostics under `results/phase8/validation/`.

## Attacker-Visible Signals

The attacker page uses a CSP `connect-src` browser policy side-effect baseline.
For each opaque probe policy, it probes the victim app entrypoint `/` with a
normal attacker-origin fetch and listens for `securitypolicyviolation` events.

The attacker may use:

- CSP event status exposed to attacker-origin JavaScript: present or missing.
- Fetch resolution or rejection exposed to attacker-origin JavaScript.
- Elapsed time reported by attacker-origin JavaScript.
- Repeated raw rows grouped by sample ID and probe ID.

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

Ground truth may be checked after the experiment in a section labeled
`Validation / not attacker-visible`. It must not be used as the CP2 oracle.

Harness setup may create a compatible victim session before opening attacker
origin in the same Playwright browser context. That setup is not an attacker
capability and is not part of the CP2 oracle.

This checkpoint is a CSP browser policy side-effect baseline. It is not a claim
that Chrome connection-pool prioritization was reproduced.

## Evidence

Capture:

- raw rows exported from `Raw Observations Only`,
- sample ID and probe ID for each row,
- CSP event status,
- fetch outcome,
- elapsed time,
- blocked URI count/value,
- raw notes,
- a written grouping of rows by probe ID,
- observed noise or variance, without dropping rows,
- a note that filtering rules are deferred.

## Explain

Write a short note answering:

- What attacker JavaScript can observe.
- What it cannot observe.
- Which probe IDs form stable raw distributions.
- Which rows look inconsistent or runtime-dependent.
- Why ground truth is not allowed in CP2 inference.
- Why no filtering rule should be chosen until natural noise has been observed.
