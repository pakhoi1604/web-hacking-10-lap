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

Web terminal (không cần cài gì trên host):

```text
http://127.0.0.1:7681
```

Mở URL trên trình duyệt để có sẵn một shell trong container `attacker` với
`client`, `curl`, `tshark`. Cổng chỉ publish trên `127.0.0.1`. Cách cũ
`docker compose exec attacker ...` vẫn dùng được như phương án thay thế.

`client` là **skeleton** bạn phải hoàn thành (`attacker/attack.go`, 6 block TODO;
đáp án trong `docs/CP*.md`). Bản chạy sẵn để đối chiếu: `client-solution`. Chi
tiết quy trình: xem mục "Hoàn thành exploit" trong [guide.md](guide.md). Chấm:
`LAB09_RUNTIME=1 npm test`.

Analyse the capture:

- Trong web terminal:
  `tshark -r /out/capture.pcap -d 'tcp.port==10000,http2' -Y 'http2.headers.method=="CONNECT"' -T fields -e tcp.stream -e http2.streamid`
- Hoặc (tuỳ chọn) mở `capture/capture.pcap` trong Wireshark trên host →
  **Decode As…** → port **10000** → **HTTP2** (h2c trên cổng phi chuẩn không tự
  nhận diện).

Stop and reset:

```bash
./script.sh down
rm -f capture/capture.pcap
```

Tests:

```bash
npm test                       # static contract checks (no Docker needed)
LAB09_RUNTIME=1 npm test       # + runtime isolation + grader (insecure stack up)
LAB09_STACK=secure LAB09_RUNTIME=1 npm test   # + defense contract (secure stack up)
```

Defense (CP3):

```bash
./script.sh cp3            # RBAC default-deny (config A); same attack now 403
./script.sh secure-strict  # allow_connect:false (config B, root-cause)
```

`cp3`/`secure-strict` switch to the `defense/` proxy (patched Envoy v1.34.13) and
`down` first; `./script.sh down && ./script.sh up` returns to the insecure lab. See
[docs/CP3.md](docs/CP3.md).

Troubleshooting:

- If `proxy` never becomes healthy, its config failed to load. Check
  `docker compose logs proxy` for a schema/`@type` error.
- If `capture.pcap` is empty, confirm `lab09-observer` is running; it shares the
  proxy network namespace and captures on `eth0`.
- Reproducibility (pinned digests, module versions, reset): see
  [reproducibility.md](reproducibility.md).
