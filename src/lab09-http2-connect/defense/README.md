# Defense — hardened Envoy forward proxy (CP3)

Two shipped postures, both on a **patched Envoy `v1.34.13`** (pinned by digest).
Pick per whether the CONNECT feature is actually needed.

| Config | Mechanism | When to use |
| --- | --- | --- |
| `envoy.secure.yaml` (A, default) | HTTP/2 + CONNECT still on; **RBAC default-deny** refuses every destination | teaching differential; or when CONNECT must stay enabled |
| `envoy.secure-strict.yaml` (B) | `allow_connect: false` — CONNECT never upgraded | **recommended** when CONNECT is unused (it is here) |

## Why a patched Envoy, not the victim's 1.34.1 (CVE-2026-26308)

The victim pins Envoy `1.34.1`. The **RBAC filter** in Envoy `< 1.34.13`
concatenates duplicate HTTP header values before matching, letting an attacker
bypass RBAC rules with duplicate headers (CVE-2026-26308, fixed in 1.34.13). The
lab attacker emits raw HPACK, so it could send a duplicate `:authority`. The
defense image therefore **should** be `>= 1.34.13` as baseline hygiene — a
hardened proxy must also be a *patched* proxy, not just a reconfigured one.

Nuance for THIS config: CVE-2026-26308 bypasses **DENY** matches via header
concatenation, and config A uses ALLOW + an **empty** policy that matches on no
headers at all, so the dup-header trick cannot forge membership in the allow set —
config A would hold even on 1.34.1. The patch is strictly load-bearing for a
DENY-based variant (e.g. an `:authority` denylist), which is one more reason to
prefer default-deny. We still pin `>= 1.34.13` because shipping a knowingly-CVE'd
proxy is the wrong lesson.

## Config A — RBAC default-deny (the real control)

```yaml
http_filters:
- name: envoy.filters.http.rbac        # runs BEFORE dynamic_forward_proxy
  typed_config:
    "@type": type.googleapis.com/envoy.extensions.filters.http.rbac.v3.RBAC
    rules:
      action: ALLOW
      policies: {}                     # ALLOW + no policy matches => deny everything
```

Observed: every CONNECT is refused with `:status 403` before the dynamic forward
proxy resolves or dials, and the access log records the reason:

```
lab09-access method=CONNECT authority=internal-a:80 code=403 details=rbac_access_denied_matched_policy[none] flags=-
```

`details=rbac_access_denied_matched_policy[none]` is the positive proof that RBAC
policy — not a broken proxy — refused the tunnel. The proxy still speaks h2c and
still parses CONNECT (`MAX_CONCURRENT_STREAMS=2` is still read), so the denial is a
**destination** decision, not a dead codec.

### Why default-deny, not a `:authority` allow/deny list

- Envoy matches the **CONNECT target (`host:port`)**, not the `:authority` header,
  for upgrade routes — a hostname-only matcher (`internal-a`, no port) fails **open**.
- A denylist is bypassable by **IP literal** (`172.28.244.20:80`): RBAC header
  matchers are string/regex, not CIDR, and RBAC CIDR applies to L3
  `source_ip`/`destination_ip` (the downstream address, not the tunnel target).
- An empty **ALLOW** set denies every destination regardless of host-vs-IP or port.
  This lab has no legitimate CONNECT target, so the allow set is empty.

### The "block RFC1918 / private ranges" control is NOT enforced here

Resolution-time RFC1918 blocking is not expressible on the DFP CONNECT path in
Envoy (no "refuse private DNS answers" knob; RBAC CIDR ≠ tunnel target). Default-deny
already covers the internal target by *not allow-listing it*. In production the
private-range control is **out-of-band**: a network egress policy (firewall /
NetworkPolicy) or a DNS resolver that refuses private answers. Do not claim the
RBAC filter enforces RFC1918 — it does not.

### Threat note — single point of failure

With CONNECT enabled, config A's entire boundary is one RBAC filter on one
(patched) proxy. `dynamic_forward_proxy` will resolve and dial anything that slips
past it. That is why config B (below) is the recommended posture when CONNECT is
not a required feature.

## Config B — disable extended CONNECT (root cause, recommended)

```yaml
http2_protocol_options:
  allow_connect: false                 # CONNECT is never upgraded to a tunnel
```

Observed: the CONNECT is not upgraded; the un-upgraded request is matched by a
`connect_matcher` route and answered `:status 403` ("forward proxy disabled"). No
tunnel, no destination logic to get wrong, no RBAC to keep patched. When the
forward-proxy CONNECT feature is not needed, removing the attack surface is
stronger than filtering it.

## Run

```bash
# config A (RBAC default-deny)
docker compose -f docker-compose.yml -f docker-compose.secure.yml up -d --build
# config B (strict, allow_connect:false)
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  -f docker-compose.secure-strict.yml up -d --build
```

See `../docs/CP3.md` for the differential checkpoint and `../tests/defense-contract.test.js`
for the contract.
