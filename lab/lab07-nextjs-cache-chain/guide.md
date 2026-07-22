# Lab 07 — Next.js Cache Classification and Replay

## Ethical Use

Run only on the supplied localhost Docker network. Do not expose port 4707,
test external targets, or replace the harmless marker with executable content.

## Scenario

The lab compares the same Pages Router SSR fixture on `next@14.2.9` and
`next@14.2.10`. Nginx terminates local TLS but has no response cache. The goal
is to distinguish a cache-policy classification gap from a genuine internal
representation replay.

## Quick Start

```bash
cd lab/lab07-nextjs-cache-chain
./script.sh test
./script.sh vulnerable
./script.sh patched
./script.sh hardened
```

Each runtime command recreates the selected victim, runs one
`baseline -> poison -> victim` transcript, and writes evidence below
`results/<transcript-id>/`. `INCONCLUSIVE` is a valid experimental result.

## Checkpoints

- [CP1 — SSR baseline](docs/CP1.md)
- [CP2 — classification gap](docs/CP2.md)
- [CP3 — replay falsification](docs/CP3.md)
- [CP4 — framework patch](docs/CP4.md)
- [CP5 — gateway hardening](docs/CP5.md)
- [Defense notes](docs/defense.md)

## Safety Invariants

- Only `127.0.0.1:4707` is published.
- `proxy_cache` is forbidden in the core gateway.
- The marker is the plain text `LAB07_POISON_MARKER`, reflected by React text
  escaping only.
- `FULL_REPLAY` requires the poison classification gap and a matching,
  trigger-free victim response; `s-maxage` alone is insufficient.
