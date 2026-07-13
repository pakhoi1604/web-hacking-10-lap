# Lab08 Environment Setup

Lab08 primary mode runs entirely inside Docker. The host exposes only noVNC and
Chrome DevTools Protocol for the pinned Chromium browser.

Run service commands from the lab directory:

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
```

## Primary Insecure Services

```bash
docker compose up --build victim redirect-targets attacker observer proxy browser
```

Host URLs:

- noVNC browser UI: `http://127.0.0.1:6080`
- Chrome DevTools Protocol: `http://127.0.0.1:9222/json`

Inside Docker Chromium, use:

- Victim: `https://victim.lab08.test/`
- Attacker: `https://attacker.evil.test/`
- Redirect targets:
  - `https://guest.lab08.test/`
  - `https://user.lab08.test/`
  - `https://admin.lab08.test/`
  - `https://landing.lab08.test/`

No host `/etc/hosts` changes are required. The fake domains resolve inside the
Docker network through the proxy aliases. The lab CA and server certificate are
generated into a Docker volume at startup and are trusted by the browser
container.

Training victim accounts:

```text
maya / maya123
alex / alex123
sam  / sam123
```

## Secure Overlay

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  up --build victim redirect-targets attacker observer proxy browser
```

The secure overlay sets `LAB_MODE=secure` for the victim. Use it for CP3. All
training accounts should redirect to `https://landing.lab08.test/`.

## Browser Runner

The default browser-runner command preserves the older fetch comparison
matrix:

```bash
SAMPLE_COUNT=3 docker compose --profile runner run --rm browser-runner
```

Useful knobs:

```bash
SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner
HEADLESS=false docker compose --profile runner run --rm browser-runner
RUNNER_MODE=baseline docker compose --profile runner run --rm browser-runner
RUNNER_MODE=fetch-audit SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner
```

Inspect fetch matrix output with:

```bash
sed -n '1,220p' results/fetch-matrix/summary.md
```

Inspect fetch audit output with:

```bash
sed -n '1,220p' results/fetch-audit/summary.md
```

## Navigation Oracle Validation

Use the navigation audit to validate the primary CP2 popup top-level navigation oracle in
pinned Chromium:

```bash
RUNNER_MODE=navigation-audit SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner
```

For secure-mode validation:

```bash
RUNNER_MODE=navigation-audit NAV_MODE=secure SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner
```

The browser container starts Chromium with `--disable-popup-blocking` so popup probes
are not silently blocked. The navigation audit requires exact probe mapping
(guest->probe-a, user->probe-b, admin->probe-c) for insecure mode. Secure mode must
collapse the role-specific signal to a common landing baseline or equivalent
no-signal distribution. Any `popup-blocked`, `all-probes-present`, or
`all-probes-missing` result causes the audit to fail.

Expected navigation audit outputs:

- `results/navigation-audit/raw/attacker-observed/navigation-audit-attacker-observed.json`
- `results/navigation-audit/raw/debug-trace/navigation-audit-debug-notes.json`
- `results/navigation-audit/validation/navigation-audit-navigation-diagnostics.json`
- `results/navigation-audit/browser-metadata.json`
- `results/navigation-audit/summary.md`

If the navigation audit fails, do not treat the navigation/form oracle as validated primary
behavior. Record the failure, classifier reason code, browser metadata, raw
attacker rows, and validation-only correlation summary in
`context/research/job018/validate.md`.

## Common Path Mistakes

- Opening `https://victim.lab08.test/` in a host browser will not work without
  host DNS changes. Use noVNC.
- The observer is not exposed on localhost. It is intentionally
  Docker-network-only.
- The legacy localhost `5xx8` ports are not exposed in primary mode.

## Common Startup Warnings

These browser container messages are expected in the minimal Docker desktop
environment and are not fatal by themselves:

- `Could not resolve keysym ...`
- `Failed to connect to the bus: ... /run/dbus/system_bus_socket`
- `Registration response error message: DEPRECATED_ENDPOINT`
- `vkCreateInstance: Found no drivers`

Treat the browser as started when the log contains `Launching Chromium from ...`
and `DevTools listening on ...`. Chromium logs the internal debugging port used
inside the container; the host-facing endpoint remains `127.0.0.1:9222`. Verify
from the host:

```bash
curl http://127.0.0.1:9222/json/version
```

Open the UI through:

```text
http://127.0.0.1:6080
```

If Chromium logs `net_error -202`, that is `ERR_CERT_AUTHORITY_INVALID`. Rebuild
the browser image so the lab CA is imported into Chromium's NSS profile as well
as the OS trust store.
