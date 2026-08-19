# Victim — insecure Envoy forward proxy

`envoy.insecure.yaml` is deliberately misconfigured to allow HTTP/2 `CONNECT`
tunneling to any destination. Each of the five vulnerability conditions maps to
one config knob:

| # | Condition | Where |
|---|-----------|-------|
| 1 | HTTP/2 codec on the listener | `codec_type: HTTP2` |
| 2 | Extended CONNECT accepted | `http2_protocol_options.allow_connect: true` |
| 3 | Dynamic destination, **no allowlist** | `route.match.connect_matcher: {}` + `dynamic_forward_proxy` filter/cluster |
| 4 | **No** RFC1918 / egress filter | absence of any destination filter on the cluster |
| 5 | Listener reachable by the attacker | listener bound on the `edge` network, port 10000 |

Condition #3 + #4 together are the core flaw: the proxy resolves and connects to
whatever `:authority` the client sends, with no allowlist and no private-range
block, so the tunnel reaches the isolated internal network.

## Deviations from the source blog (intentional)

The reference config in flomb's post reproduces the *technique* but contains a
config bug and lacks a knob needed for a testable oracle. Both are fixed here and
called out so the deviation is auditable:

1. **`http_filters` is a single list, `dynamic_forward_proxy` before `router`.**
   The blog YAML declares `http_filters:` twice at the same level. YAML
   duplicate-key semantics keep only the last mapping, so the
   `dynamic_forward_proxy` filter is silently dropped, the dynamic `:authority`
   never resolves, and CONNECT to a dynamic target fails. Copying the blog
   "faithfully" yields a broken lab. The Docker healthcheck smoke-asserts the
   config actually loaded (admin `/ready` = LIVE) before anything trusts it.

2. **`max_concurrent_streams: 2`.** Left at Envoy's ~100 default the throttle
   branch of the CP2b oracle is never reached and the "distinguished from
   throttled" claim would be vacuous. Pinning it low makes the branch reachable
   and the stream ceiling deterministic.

## No defense here

This is the insecure phase. There is intentionally **no** `:authority`
allowlist, no RFC1918/CIDR block, no RBAC filter, and no `ProxyRequests off`.
Those belong to the separate defense phase (CP3).
