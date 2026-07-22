# Lab08 — Cross-Platform Insecure Browser XS-Leak

Lab08 is an insecure-only XS-Leak redirect-host fixture. It runs a complete
local lab in Docker: victim, attacker, authoritative DNS, and a pinned Chromium
desktop container.

## Start

```bash
docker compose up --build
```

Open the browser GUI from the host:

```text
https://127.0.0.1:3001/
```

Accept the local certificate warning. This is the LinuxServer Chromium Selkies
web GUI, not a host-installed browser and not a custom noVNC stack.

## Exercise

Inside the container browser:

1. Open `http://auth.victim.test/lab`.
2. Choose `Seed user role` or `Seed admin role`.
3. Open `http://attacker.test/`.
4. Click `Open upstream-adapted PoC`, then click `Start upstream-adapted PoC`.

The role seed page is the control plane. The attacker page is the data plane.
The attacker must infer only from browser-observable side effects; it must not
read victim bodies, headers, cookies, DOM, logs, or DNS/server truth.

## Stop and reset

```bash
docker compose down
```

The browser uses a fresh `/tmp/lab08-chromium-profile` profile on container
startup. Removing containers resets the session.

## Boundaries

- No hosts-file edits.
- No host DNS setup.
- No VNC client installation.
- No manual architecture selection.
- No secure/defense mode in this plan.
- Only `127.0.0.1:3001` is published to the host.

## Test

```bash
npm test
docker compose config
```

Fixture startup is not the same as exploit reproduction. A fixed-threshold PoC
can complete and still fail to reproduce the upstream behavioral signal.

## Platform qualification

Retained evidence lives under `results/cross-platform/`. A platform is claimed
as supported only after a native run records Docker/runtime metadata, selected
image architecture, Chromium version, GUI behavior, DNS, session flow, holder
capacity, and PoC taxonomy. The current Arch Linux amd64 smoke is development
evidence only; Windows, Ubuntu, macOS Intel, and macOS Apple Silicon remain
pending until their native bundles exist.
