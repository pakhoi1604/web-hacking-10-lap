# Lab09 Setup

Requirements:

- Docker Engine with Compose v2.
- No host DNS, hosts-file edits, or ports published to the host (the lab is
  fully internal; only the observer writes `capture/capture.pcap` to disk).

Start:

```bash
cd lab/lab09-http2-connect
./script.sh up          # docker compose up -d --build
```

Wait for `lab09-proxy` to report healthy (admin `/ready` = LIVE). Then follow
the checkpoints in [guide.md](guide.md).

Analyse the capture:

- Open `capture/capture.pcap` in Wireshark.
- Right-click a packet → **Decode As…** → port **10000** → **HTTP2** (h2c on a
  non-standard port is not auto-detected).

Stop and reset:

```bash
./script.sh down
rm -f capture/capture.pcap
```

Tests:

```bash
npm test                       # static contract checks (no Docker needed)
LAB09_RUNTIME=1 npm test       # + runtime isolation checks (stack must be up)
```

Troubleshooting:

- If `proxy` never becomes healthy, its config failed to load. Check
  `docker compose logs proxy` for a schema/`@type` error.
- If `capture.pcap` is empty, confirm `lab09-observer` is running; it shares the
  proxy network namespace and captures on `eth0`.
- Reproducibility (pinned digests, module versions, reset): see
  [reproducibility.md](reproducibility.md).
