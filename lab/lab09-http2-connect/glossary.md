# Glossary

- **CONNECT** — an HTTP method asking a proxy to open a raw TCP tunnel to a
  destination host:port. In HTTP/1 it monopolises the whole connection; in
  HTTP/2 it runs inside a single stream, so one connection carries many tunnels.
- **h2c** — HTTP/2 over cleartext (no TLS). This lab speaks h2c with
  prior-knowledge (the client sends the HTTP/2 preface directly).
- **Stream / stream id** — an independent request/response inside one HTTP/2
  connection. Client-initiated streams use odd, increasing ids (1, 3, 5, …).
- **Multiplexing** — many concurrent streams over one TCP connection. It is what
  lets one CONNECT connection host many simultaneous tunnels (CP1).
- **MAX_CONCURRENT_STREAMS** — a `SETTINGS` value advertising how many streams
  may be open at once. Exceeding it is a protocol violation (here Envoy tears the
  connection down).
- **RST_STREAM** — a frame that abruptly ends a single stream with an error code
  (e.g. `REFUSED_STREAM`, `CONNECT_ERROR`, `NO_ERROR`).
- **REFUSED_STREAM** — an error code meaning the server refused the stream before
  processing — a "back off and retry" signal, not "closed".
- **Dynamic forward proxy** — an Envoy feature that resolves and connects to a
  destination taken from the request at runtime, instead of a preconfigured
  upstream. Without an allowlist this is what makes arbitrary CONNECT targets
  reachable.
- **Forward proxy vs reverse proxy** — a forward proxy makes outbound requests on
  a client's behalf (the risk here); a reverse proxy fronts known backends.
- **RFC1918 / private ranges** — `10/8`, `172.16/12`, `192.168/16`: internal
  address space a forward proxy should normally refuse to tunnel to.
- **Oracle** — an observable signal (here per-stream `:status` / reset behaviour)
  that reveals hidden state, e.g. whether an internal port is open.
- **SSRF (Server-Side Request Forgery)** — making a server issue requests on the
  attacker's behalf to reach places the attacker cannot. Here the forward proxy
  is the confused deputy: it sits on both `edge` and `internal`, so a CONNECT
  through it reaches the isolated internal network (CP2).
- **Pseudo-header** — HTTP/2 request/response metadata carried as `:`-prefixed
  fields inside a `HEADERS` frame: `:method`, `:authority`, `:status`. A CONNECT
  tunnel is opened by `:method = CONNECT` + `:authority = host:port`.
- **`:authority`** — the pseudo-header naming the CONNECT destination
  (`host:port`). With a dynamic forward proxy and no allowlist, whatever the
  client puts here is what the proxy resolves and dials — the core of CP2.
- **HTTP/2 preface / prior-knowledge** — the fixed byte string a client sends to
  start an HTTP/2 connection directly, without an HTTP/1 `Upgrade` handshake.
  This lab's client speaks h2c with prior knowledge (see **h2c**).
- **SETTINGS** — the first frame each side sends to advertise connection
  parameters (e.g. `MAX_CONCURRENT_STREAMS`). A correct scanner reads the
  server's SETTINGS before deciding how many streams to open.
- **HEADERS frame** — carries a stream's (pseudo-)headers; a `CONNECT` HEADERS
  opens the tunnel.
- **DATA frame** — carries stream payload bytes. After a CONNECT `:status 200`
  the stream is a transparent byte pipe, so the tunnelled HTTP/1.1 request is
  sent as DATA on that same stream (CP2).
- **Extended CONNECT (`allow_connect`)** — the Envoy switch that lets the HTTP/2
  codec accept `CONNECT`. Off by default; turning it on is vulnerability
  condition #2.
- **`connect_matcher`** — the Envoy route match that catches *any* CONNECT for
  *any* `:authority` (condition #3); with no allowlist it routes every tunnel to
  the dynamic forward proxy.
- **GOAWAY** — a connection-level frame telling the peer to stop opening new
  streams (graceful shutdown). Its **absence** in CP2b is the tell: Envoy tears
  the whole connection down instead of signalling per-stream.
- **ENHANCE_YOUR_CALM** — an HTTP/2 error code meaning "you are being too
  aggressive, back off" — a throttle signal, not "closed". The client maps it
  (and `REFUSED_STREAM`) to *throttled*.
- **Circuit breaker** — Envoy's upstream-limit path; it returns `:status 503`,
  the same shape as a refused (closed) port. That overlap is why the CP2b
  throttle branch is identified by **connection teardown**, not by `503`.
- **Half-closed stream** — a stream that has sent its end but still counts
  against `MAX_CONCURRENT_STREAMS` (RFC 7540 §5.1.2). The client therefore
  `RST_STREAM(CANCEL)`s each classified stream to free the slot deterministically.
- **Controlled capability** — a deliberate scope limit on the lab tool: it only
  accepts destinations listed in `targets.txt`, with no CIDR/range expansion, so
  it never becomes a general-purpose scanner.
- **RBAC (Role-Based Access Control filter)** — the Envoy HTTP filter used in the
  CP3 defense. With `action: ALLOW` and empty `policies`, nothing is permitted →
  every CONNECT is denied (default-deny). It runs before the dynamic forward proxy
  so the deny happens before any resolve/dial.
- **Default-deny / allow-list** — deny everything unless explicitly allowed. Chosen
  over a denylist because an empty allow set refuses every destination regardless
  of hostname-vs-IP or port, so it cannot be bypassed by an IP literal.
- **Denylist bypass (`:authority`)** — a denylist that blocks `internal-a` is
  evaded by sending the IP literal `172.28.244.20:80`; RBAC header matchers are
  string/regex (not CIDR), and Envoy matches the CONNECT **target host:port**, not
  the `:authority` header — a hostname-only matcher fails open. Hence default-deny.
- **access_log / RESPONSE_CODE_DETAILS** — Envoy per-request log. The
  `%RESPONSE_CODE_DETAILS%` field carries `rbac_access_denied_matched_policy[none]`
  on a policy denial — the *positive proof* the CP3 differential asserts on (vs the
  weak "no flag appeared").
- **Egress policy (RFC1918 control)** — the real-world way to block a proxy from
  reaching private ranges: a network firewall / Kubernetes NetworkPolicy or a
  resolver that refuses private answers. Envoy's DFP CONNECT path cannot enforce it
  at resolution time, so it is **out-of-band** — not something RBAC provides.
