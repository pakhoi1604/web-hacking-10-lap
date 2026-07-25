# Reproducibility

Pinned inputs so the lab reproduces identically. All container images are pinned
by immutable `@sha256` digest; the Go client is built from vendored, checksummed
modules with no network access in the build.

## Container images

| Image | Tag | Digest |
|-------|-----|--------|
| envoyproxy/envoy (victim, insecure) | v1.34.1 | `sha256:007da57c2c328a90bd4e6d99b70bd899132f1b4a9426ccafe25437cf84a60c14` |
| envoyproxy/envoy (defense, CP3) | v1.34.13 | `sha256:a27ac382cb5f4d3bebb665a4f557a8e96266a724813e1b89a6fb0b31d4f63a39` |
| nginx | 1.27-alpine | `sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10` |
| alpine | 3.20 | `sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc` |
| golang (builder) | 1.26-alpine | `sha256:0178a641fbb4858c5f1b48e34bdaabe0350a330a1b1149aabd498d0699ff5fb2` |

The defense proxy (`defense/`) pins Envoy **v1.34.13** — the CVE-2026-26308 fix
(RBAC duplicate-header bypass in `< 1.34.13`). It ships two configs selected by
compose: `envoy.secure.yaml` (config A, RBAC default-deny) and
`envoy.secure-strict.yaml` (config B, `allow_connect:false`). Runtime stack is
selected by `LAB09_STACK=insecure|secure`.

## Attacker client (Go)

- Go directive: `go 1.23` (built with the pinned `golang:1.26-alpine` builder).
- Modules (see `attacker/go.mod` / `go.sum`, vendored under `attacker/vendor/`):
  - `golang.org/x/net v0.30.0`
  - `golang.org/x/text v0.19.0` (indirect)
- Build is hermetic: `CGO_ENABLED=0 GOFLAGS=-mod=vendor go build -trimpath`.
- Two binaries from one source, selected by build tag (`attacker/attack.go` is the
  student skeleton `//go:build !solution`; `attacker/attack_solution.go` is the
  reference `//go:build solution`):
  - `client` — default build (`go build`); panics at any unfinished block.
  - `client-solution` — `go build -tags solution`; the reference the grader runs.
- `attack_solution.go` is the source of truth for the answers embedded in
  `docs/CP*.md`; keep the two in sync if the attack logic ever changes.

## Attacker terminal tooling

Installed into the `attacker` image from the pinned `alpine:3.20` community repo:

- `ttyd 1.7.7-r0` — browser web terminal, published loopback-only on
  `127.0.0.1:7681`.
- `tshark 4.2.5-r0` — read `capture.pcap` in-terminal (CP1) without host GUI.

## Determinism knobs

- `max_concurrent_streams: 2` in `victim/envoy.insecure.yaml` fixes the stream
  ceiling (drives the CP2b throttle branch deterministically).
- `attacker/targets.txt` is a fixed list; the client has no CIDR/range expansion.
- Proxy edge interface pinned to `eth0` via network `priority`, so the observer's
  `-i eth0` capture is stable.

## M3 regression (automated before/after)

```bash
./script.sh regression           # = npm run regression = node tests/regression.mjs
```

One command drives the SAME `client-solution` across the insecure and both patched
stacks, reads verdicts from output/log signals (not exit codes), and writes
`evidence/regression/summary.json` — the committed proof that the vulnerable stack
reproduces the SSRF and the patched stacks refuse it, tied to the pinned Envoy
digests recorded in that file. `npm test` statically guards the artifact
(`pass: true`). Regenerate it with the command above; never hand-edit the JSON.

## Reset / rebuild

```bash
cd lab/lab09-http2-connect
./script.sh down                 # stop + remove containers/networks
rm -f capture/capture.pcap       # drop the previous capture
./script.sh up                   # rebuild from pinned inputs
```

To re-vendor the Go client after a dependency change:

```bash
cd attacker && go mod tidy && go mod vendor
```
