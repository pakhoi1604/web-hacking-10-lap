# CP2 - Student-Written Navigation Measurement

CP2 measures whether an attacker-origin page can collect browser-exposed
side-channel rows from the victim entrypoint `/`. The primary workflow uses
top-level popup navigation so the victim's `SameSite=Lax` session cookie can be
sent on a safe cross-site navigation.

The runtime page records raw observations only. It does not infer the answer,
rank candidates, calculate confidence, or filter rows.

No synthetic noise is added before measurement. Filtering rules are deferred
until the raw data has been inspected.

## Predict

Before you run the attacker page, classify which evidence should be allowed and
which evidence should be forbidden. Predict what a stable distribution would
look like if one opaque probe corresponds to the redirected target.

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

## Primary Attacker-Visible Signals

The primary CP2 path uses a popup top-level navigation probe. The probe page
sets a CSP `form-action` policy with a `report-uri` endpoint on the attacker
origin, submits a safe GET form to the victim entrypoint `/`, and records
`securitypolicyviolation` events before the probe document navigates away.

The attacker may use:

- CSP event status exposed to attacker-origin JavaScript via `postMessage`.
- CSP violation reports delivered by the browser to the attacker-origin
  `report-uri` endpoint.
- Navigation outcome such as `csp-violation-before-navigation`,
  `csp-report-received`, `popup-blocked`, or `timeout`.
- Raw fields: `schemaVersion`, `navigation`, `cspEvent`, `cspReport`,
  `timing`, `popupOpened`, `eventCount`, and `reportCount`.
- Elapsed time reported by attacker-origin JavaScript.
- Repeated raw rows grouped by sample ID and opaque probe ID.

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

CSP violation reports collected via `report-uri` are browser-generated reports
produced by the attacker's own CSP policy, delivered to the attacker origin.
They are not victim response reads, observer logs, proxy logs, HAR, DevTools,
or Playwright network data. The report endpoint keyed by request id only stores
reports that the browser emits for a CSP policy that the attacker page defined.

## Optional Fetch Comparison

The older fetch/connect-src comparison remains available at:

```text
https://attacker.evil.test/cp2-reference
```

That mode is useful for comparing subrequest behavior with navigation behavior,
but it is not the primary oracle for the `SameSite=Lax` design.

For a natural-noise audit of the older fetch comparison:

```bash
RUNNER_MODE=fetch-audit SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner
```

For the primary navigation oracle validation:

```bash
RUNNER_MODE=navigation-audit SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner
```

For secure-mode navigation validation:

```bash
RUNNER_MODE=navigation-audit NAV_MODE=secure SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner
```

The navigation audit requires exact probe mapping:
- Insecure: guest -> probe-a, user -> probe-b, admin -> probe-c (each state has exactly one opaque probe with no CSP violation).
- Secure: guest/user/admin either collapse to the same landing baseline probe or
  produce equivalent no-signal distributions across all roles.

Any `popup-blocked` row causes the audit to fail. `all probes present` and
`all probes missing` are also failed measurements, not evidence for CP2.

## Research Fidelity

This lab follows the documented XS-Leaks `form-action` cross-origin redirect
primitive, but the useful signal is browser-version-specific. The victim
session cookie remains `HttpOnly; Secure; SameSite=Lax`; the cookie is only the
state precondition that lets the victim choose a private redirect topology. The
attacker oracle is the browser-visible side effect of the attacker's CSP policy,
not a cookie read.

If pinned Chromium does not produce exactly one stable distinguishing probe for
guest, user, and admin in insecure mode, CP2 must be recorded as a failed
realistic oracle investigation. Keep `/cp2-reference` as an optional
fetch/connect-src comparison only.

Validation output separates:

- attacker-visible raw rows in `raw/attacker-observed/`,
- validation-only CSP policy, session, and redirect correlation diagnostics in
  `validation/`,
- final classifier result and reason code in `summary.md`.

## Evidence

Capture:

- raw rows exported from `Raw Observations Only`,
- sample ID and probe ID for each row,
- CSP event status,
- navigation outcome,
- popup opened,
- event count and report count,
- elapsed time,
- violation count and blocked URI,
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
