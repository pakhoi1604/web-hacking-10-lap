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
