# Lab08 Guide

## Goal

This lab demonstrates an XS-Leak design mistake: a victim login endpoint
redirects to different hostnames based on a fake role. The attacker cannot read
the victim response, but can attempt to infer state through browser connection
pool side effects.

## Architecture

```text
Host browser
  -> https://127.0.0.1:3001/
  -> browser container GUI

Docker internal lab network, 172.28.240.0/24
  attacker 172.28.240.10  attacker.test and *.attacker.test
  victim   172.28.240.20  auth/admin/app.victim.test
  browser  172.28.240.30  Chromium desktop
  dns      172.28.240.53  authoritative lab DNS
```

The browser also attaches to `lab08-gui`, a host-facing boundary network used
only for the GUI port. Victim, attacker, and DNS remain internal-only.

## Run

```bash
docker compose up --build
```

Open:

```text
https://127.0.0.1:3001/
```

Inside the streamed Chromium window, the startup page should be:

```text
http://auth.victim.test/lab
```

If a stale tab appears, open that URL manually inside the container browser.

## Exercise

1. On `auth.victim.test/lab`, seed `user` or `admin`.
2. Go to `http://attacker.test/`.
3. Click `Open upstream-adapted PoC`.
4. In the PoC window, click `Start upstream-adapted PoC`; it creates a popunder and runs one fixed comparison.

## Evidence boundary

Allowed attacker-side evidence:

- popup/iframe timing behavior;
- fixed upstream-style `result > 500` branch;
- whether the fixed gate completed or failed.

Forbidden attacker-side evidence:

- victim response body;
- victim response headers;
- victim cookies;
- victim DOM;
- server logs;
- DNS logs;
- debug headers;
- role input from the user;
- observer/verdict endpoint;
- tuned retry loop or tuned threshold.

## Result interpretation

`UPSTREAM_POC_COMPLETED` means the local fixture and fixed gate ran.

`UPSTREAM_FIXED_THRESHOLD_FAILED` means the fixed upstream threshold did not
produce a qualifying signal. This is a valid experimental result, not a success
claim.

`UPSTREAM_POC_BEHAVIOR_REPRODUCED` may be claimed only after the fixed gate
meets the predeclared behavior without tuning the threshold, order, holder
count, waits, flags, or classifier.

## Supported-platform claims

Use `results/cross-platform/` for qualification evidence. A Compose file that
parses is not enough. Each supported platform needs a native evidence bundle
with Docker versions, selected image architecture, Chromium version, GUI URL
behavior, DNS checks, session redirects, 255-holder acceptance, and a frozen
PoC taxonomy label.

Do not count QEMU, an architecture override, or a retuned PoC as a pass. If a
platform lacks evidence, document it as pending instead of implying support.
