---
phase: 1
title: "CP0 topology and protocol"
status: completed
priority: P1
dependencies: []
---

# Phase 1: CP0 topology and protocol

## Overview

Make the current HTTPS Docker browser path a direct, genuinely cross-site,
HTTP/1.1-only measurement environment. This phase changes no attacker oracle;
it only proves the environmental assumptions that later phases require.

## Requirements

- `attacker.test` and `victim.test` must be distinct sites, not merely ports
  or sibling subdomains of `lab08.test`.
- Chromium resolves wildcard victim and pool hosts locally, trusts only the lab
  CA, uses direct connections, has QUIC disabled, and negotiates HTTP/1.1.
- The host continues to expose only `127.0.0.1:6080` and `127.0.0.1:9222`.
- Existing `*.lab08.test` paths remain only for legacy/negative-control
  documentation until their replacement is fully validated.

## Architecture

Add exactly two services for the whole plan:

1. `dns`: CoreDNS (or an equivalently minimal authoritative DNS server) for
   `attacker.test`, `*.victim.test`, and `*.pool.attacker.test`.
2. `pool-server`: implemented in Phase 2 and routed by the existing nginx
   gateway.

The existing `proxy` service remains a reverse gateway, never an explicit
forward proxy. Extend its TLS virtual-host routing; do not add a browser proxy
flag.

## Related Code Files

- Modify: `lab/lab08-xss-leak-redireacts/docker-compose.yml`
- Modify: `lab/lab08-xss-leak-redireacts/infra/nginx.conf`
- Modify: `lab/lab08-xss-leak-redireacts/certs/generate-certs.sh`
- Modify: `lab/lab08-xss-leak-redireacts/browser/start-browser.sh`
- Modify: `lab/lab08-xss-leak-redireacts/browser/Dockerfile` only if the DNS
  diagnostic client is absent.
- Create: `lab/lab08-xss-leak-redireacts/dns/Dockerfile`
- Create: `lab/lab08-xss-leak-redireacts/dns/Corefile`
- Create: `lab/lab08-xss-leak-redireacts/browser-runner/environment-audit.js`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/Dockerfile`
- Modify: `lab/lab08-xss-leak-redireacts/browser-runner/runner.js`
- Modify: `lab/lab08-xss-leak-redireacts/tests/lab08_static.test.js`

## Implementation Steps

1. Define primary names: `attacker.test`, `auth.victim.test`,
   `admin.victim.test`, `app.victim.test`, `portal.victim.test`,
   `ajj.pool.attacker.test`, `000.pool.attacker.test`, and
   `sNNN.pool.attacker.test`.
2. Add the DNS service with wildcard A records resolving all names to the
   existing gateway. Configure the browser and runner to use that resolver;
   do not rely on Docker aliases for wildcard blocker names.
3. Extend CA SANs for `attacker.test`, `*.victim.test`, and
   `*.pool.attacker.test`. Preserve generated certificates in the existing
   volume only; never commit key material.
4. Extend nginx maps/server names. Keep `listen 443 ssl` without HTTP/2,
   omit `Alt-Svc`, pass `Host`, and set no buffering/caching on future pool
   paths.
5. Add Chromium flags that disable QUIC and preserve direct DNS routing. Do
   not set `--proxy-server`; retain noVNC/CDP local bindings.
6. Write `environment-audit` to collect, as validation-only data: browser
   version, flags, container image digest, DNS result, certificate trust,
   request protocol, `Sec-Fetch-Site`, `Sec-Fetch-Mode`, `Sec-Fetch-Dest`,
   and absence of proxy/Alt-Svc.
7. Add static/Compose tests for only-localhost ports, DNS names, SANs, direct
   routing, H1 configuration, and no QUIC/proxy flag.

## Success Criteria

- [x] Docker Chromium reaches `https://attacker.test` and
  `https://auth.victim.test` with the lab CA trusted.
- [x] Victim validation log observes a top-level navigation with
  `Sec-Fetch-Site: cross-site`, `navigate`, and `document`.
- [x] CP0 captures HTTP/1.1 for victim, comparator, and clock requests.
- [x] No public port beyond 6080/9222; no explicit proxy route; no HTTP/2,
  QUIC, or Alt-Svc on the measurement path.

## Outcome (2026-07-19)

The pinned Chromium environment audit passed. It recorded trusted lab TLS,
cross-site top-level navigation, HTTP/1.1 for the attacker, victim comparator,
and clock paths, plus the required direct-routing and protocol constraints.
See `lab/lab08-xss-leak-redireacts/results/environment-audit/`.

## Risk Assessment

Wildcard DNS or SAN failures can look like timing failures. Make CP0 an
independent hard stop and keep its diagnostics separate from attacker evidence.
