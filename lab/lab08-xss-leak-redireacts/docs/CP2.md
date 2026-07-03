# CP2 - Attacker-Observed CSP Baseline

CP2 measures whether an attacker-origin page can infer the redirect target using
only browser-exposed side effects.

## Predict

Before you run the attacker page, classify which evidence should be allowed and
which evidence should be forbidden.

## Run

Start the insecure services:

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose up --build victim redirect-targets attacker observer proxy
```

The lab uses different localhost ports to create different origins while
keeping cookie behavior simple for the logged-in victim model.
In this local setup the browser traffic is same-site but cross-origin by port.
That keeps cookie behavior easy to observe without changing the XS-Leak lesson.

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

Then open the attacker UI and run the experiment:

```text
http://127.0.0.1:5108/
```

## Attacker-Visible Signals

The attacker page uses a CSP `connect-src` browser policy side-effect baseline.
For each candidate redirect target, it probes the victim app entrypoint `/`
with a normal attacker-origin fetch and listens for `securitypolicyviolation`
events.

The attacker may use:

- CSP violation event data exposed to attacker-origin JavaScript.
- Fetch resolution or rejection exposed to attacker-origin JavaScript.
- Repeated sample rows and local scoring.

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

## Expected Result

In insecure mode, repeated samples should infer the redirect target associated
with the logged-in browser session. Validation data may be checked separately,
but it must remain labeled as not attacker-visible.

Harness setup may create a compatible victim session before opening attacker
origin in the same Playwright browser context. That setup is not an attacker
capability and is not part of the CP2 oracle.

In this local setup the browser can include the victim session cookie on the
cross-origin request because the request is same-site but cross-origin by port.
The attacker still cannot read the cross-origin response.

This checkpoint is a CSP browser policy side-effect baseline. It is not a claim
that Chrome connection-pool prioritization was reproduced.

## Evidence

Capture:

- the raw attacker-observed rows,
- the inferred target,
- confidence and noise,
- a one-sentence limitation note saying this is a CSP baseline, not a browser
  connection-pool claim.

## Explain

Write a short note answering:

- What attacker JavaScript can observe.
- What it cannot observe.
- Why ground truth is not allowed in CP2 inference.
