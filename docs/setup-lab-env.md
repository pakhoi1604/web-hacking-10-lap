# Lab Environment Setup — Web Hacking Lab Suite

Consolidated setup guide for all labs. Common prerequisites first, then one
section per lab. All commands assume you start from the repo root and `cd` into
the lab directory shown in each section.

> Scope note: lab05 and lab10 are maintained separately and not covered here.

---

## Common prerequisites

- **Docker Engine + Docker Compose v2** — verify with `docker compose version`.
- **Node.js ≥ 18** (20+ recommended) for exploit runners / regression gates.
- **Python 3** (with `venv`) for labs whose gates run host-side pytest.
- **curl**, **bash** for checkpoint scripts.
- **(Optional) OWASP ZAP** for manual intercept/replay. ZAP is not required by any
  lab, but if you use its Docker image follow the official guide:
  <https://www.zaproxy.org/docs/docker/about/>.

### Isolation & ethics (applies to every lab)

Run only on localhost / a private Docker network. Do not expose any lab service
to the Internet, and do not apply lab techniques to external systems without
written authorization. See the "Ethical Use" section at the top of each lab's
`guide.md`.

### Hostnames

Labs that use `.test` hostnames resolve them **inside** their own Docker network
via a bundled CoreDNS/authoritative DNS service — no host `/etc/hosts` edits and
no host DNS changes are required. Where a lab publishes ports, they bind
`127.0.0.1` only.

---

## Lab 01 — Successful Errors

Directory: `lab/lab01-successful-errors`

### Prerequisites
- Docker + Compose v2.
- Node.js ≥ 18 for the exploit runner + regression gate.
- (Optional) OWASP ZAP for manual intercept/replay — not required.

### Hostnames / ports
- Insecure victim: `http://127.0.0.1:5000` (nginx → Flask victim:5000).
- Secure defense:  `http://127.0.0.1:5001` (nginx → Flask defense:5001).
- Both bind `127.0.0.1` only.

### Bring-up
```bash
./script.sh up          # victim
./script.sh up-secure   # defense
```
Compose healthcheck waits for Flask 200 before healthy; the exploit runner also polls.

### Teardown / reset
```bash
./script.sh down            # stop victim
./script.sh down-secure     # stop defense
./script.sh reset           # down -v + rebuild victim (wipe state)
./script.sh reset-secure    # down -v + rebuild defense
```

### Logs
nginx logs live on a container tmpfs (avoids host write-permission issues):
```bash
./script.sh logs           # victim stack
./script.sh logs-secure    # defense stack
```

---

## Lab 02 — ORM Leak

Directory: `lab/lab02-orm-leak`

### Prerequisites
- Docker + Compose v2.
- Python 3 with `venv` — host-side pytest + oracle. `script.sh` auto-creates
  `tests/.venv` from pinned `tests/requirements.txt` on first run.

### Hostnames / ports (localhost only)
- Insecure victim: `http://127.0.0.1:5002` (Django REST, `docker-compose.yml`).
- Secure defense:  `http://127.0.0.1:5003` (Django REST, `docker-compose.secure.yml`).
- Health: `/api/health/`. Search: `/api/stories/search/`, timing: `/api/stories/search/timing/`.

### Bring-up
```bash
./script.sh up          # victim (5002)
./script.sh up-secure   # defense (5003)
```
Compose healthcheck polls `/api/health/` (waits for migrate + seed).

### Teardown / reset
```bash
./script.sh down            # stop victim
./script.sh down-secure     # stop defense
./script.sh reset           # down -v + rebuild victim (reseed clean)
./script.sh reset-secure    # down -v + rebuild defense
```

### Exploit / gate / test
```bash
./script.sh run          # oracle vs victim  → evidence/insecure/summary.json
./script.sh run-secure   # oracle vs defense → evidence/secure/summary.json
./script.sh regress      # M3 gate, one command (builds both, differential)
./script.sh check        # compose config + pytest -m "not integration"
```

---

## Lab 03 — Redirect Loop (MangaSync Navigation & State Pipeline)

Directory: `lab/lab03-redirect-loop`

This lab boots the **MangaSync Navigation & State Pipeline** locally via Docker
Compose. Run in a controlled environment only.

### 1. Requirements

```text
Docker
Docker Compose plugin
curl
bash
Python 3
```

Quick check:

```bash
docker --version
docker compose version
curl --version
python --version
```

If your machine uses `python3` instead of `python`, create an alias or adjust the
`b64url` helper in the test scripts before running.

### 2. Services

| Service | Role | Access from host |
|---|---|---|
| `victim` | MangaSync app + `/auth/callback` | `http://127.0.0.1:5003` |
| `redirect-server` | Builds the redirect chain inside the Docker network | Internal hostname `http://redirect-server:5000` |
| `imds-mock` | Fake Instance Metadata Service | Internal only at `169.254.169.254` |
| `minio` | Fake object storage / S3 | Console at `http://127.0.0.1:9001` |
| `minio-init` | Seeds MinIO bucket + sample data | Not directly accessible |

Key networks:

```text
lab_public      172.30.0.0/24
cloud_internal  169.254.169.0/24
minio_console   network for the MinIO Console
```

Note: when building payloads / testing redirects from `victim`, use the internal
hostname `redirect-server`, not `localhost` (inside the `victim` container,
`localhost` is that container).

### 3. Start (Insecure Mode — default)

Foreground (see logs):

```bash
docker compose up --build
```

Background:

```bash
docker compose up --build -d
```

Check the app:

```bash
curl http://127.0.0.1:5003/health
```

Expected fields:

```json
{
  "ok": true,
  "service": "manga-datasync-gateway",
  "mode": "insecure"
}
```

Web UI: `http://127.0.0.1:5003`  —  demo account `user` / `manga2024`.

### 4. Checkpoint tests (Insecure Mode)

```bash
./tests/test_checkpoints.sh
```

Covers:

```text
CP1: Login flow goes through /auth/callback + return_url.
CP2: Direct IMDS access is blocked.
CP3: Redirect SSRF stays blind until diagnostic state is activated.
CP4: Redirect chain enters diagnostic state.
CP5: Diagnostic chain leaks role in security-credentials/.
CP6: Diagnostic chain leaks the simulated credential.
```

Expected: `[PASS] CP1..CP6`. (The README describes the mission at CP1–CP5 + bonus;
the checkpoint script splits the credential leak into CP6 for finer testing.)

### 5. MinIO Console (bonus)

```text
http://127.0.0.1:9001
```
In the main learning flow this credential should be harvested from CP4/CP6 first,
then used to log into MinIO to assess impact of leaked internal credentials.

### 6. Secure Mode

Secure Mode uses `docker-compose.secure`, building from `defense/` instead of `victim/`.

```bash
docker compose -f docker-compose.secure up --build -d
curl http://127.0.0.1:5003/health          # expect "mode": "secure"
./tests/test_secure.sh
```

`test_secure.sh` confirms secure responses no longer leak:

```text
FLAG{
AccessKeyId
SecretAccessKey
FakeSessionToken
169.254.169.254
```

### 7. Back to Insecure Mode

```bash
docker compose -f docker-compose.secure down
docker compose up --build -d
curl http://127.0.0.1:5003/health          # mode back to "insecure"
```

### 8. Stop and reset

```bash
docker compose down       # keep volumes
docker compose down -v    # drop volumes (reset MinIO data)
docker compose ps
docker compose logs -f victim
docker compose logs -f redirect-server
docker compose logs -f minio
```

### 9. Troubleshooting

- **Port 5003/9001 busy** — `docker compose ps`, then `docker compose down`; if
  still held by another process, stop that process with your OS tools first.
- **Docker subnet overlap** (`172.30.0.0/24`, `169.254.169.0/24`) —
  `docker network ls` / `inspect`; remove a stale lab-owned network with
  `docker network rm <name>` when no container uses it.
- **Health check not `ok: true`** — `docker compose logs victim`, then rebuild
  (`docker compose down && docker compose up --build -d`).
- **`python: command not found`** — machine only has `python3`; `alias python=python3`
  in the current shell, then re-run the test script in the same terminal.

---

## Lab 04 — Unicode Normalization

Directory: `lab/lab04-unicode-normalization`

### Requirements
- Docker + Docker Compose.
- `curl` for checkpoint scripts.
- Node.js 20+ for local unit tests.

### Insecure mode
```bash
cd lab/lab04-unicode-normalization
docker compose up --build
```
Open:
- App through proxy: `http://127.0.0.1:5004/`
- Health: `http://127.0.0.1:5004/health`
- Inspection: `http://127.0.0.1:5004/api/inspect?value=cafe%CC%81`

Checkpoint tests:
```bash
./tests/test_checkpoints.sh
```

### Secure mode
```bash
cd lab/lab04-unicode-normalization
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
./tests/test_secure.sh
```

### Local unit tests (no Docker)
```bash
cd lab/lab04-unicode-normalization
node --test tests/*.test.js
```

### Stop
```bash
docker compose down
# secure cleanup:
docker compose -f docker-compose.yml -f docker-compose.secure.yml down
```

---

## Lab 06 — ETag Length Leak

Directory: `lab/lab06-etag-length-leak`

### Requirements
- Docker Engine / Docker Desktop with Compose v2.
- Enough RAM for the Chromium desktop image (`shm_size: 2gb`) + one Chromium bot (Puppeteer).
- No host DNS change, no `/etc/hosts` edit, no VNC client.

### Start
```bash
cd lab/lab06-etag-length-leak
docker compose up --build
```
First run builds: victim (Node), attacker (Node), bot (Node + Chromium via apt),
CoreDNS, and pulls the Chromium GUI image.

### Open the GUI
```text
https://127.0.0.1:3001/
```
Accept the local cert warning. The GUI is Chromium inside a container
(LinuxServer/Selkies). Navigate to:
- `http://bot.test:1337/` — Admin Bot panel to submit URLs.
- `http://web.victim.test:3000/` — victim app (CP1 recon).
- `http://attacker.test/` — exploit page.

Chromium resolves `.test` via CoreDNS; other names are REFUSED (no Internet).

### Automated run (optional)
```bash
AUTO_REPORT=1 REPORT_COUNT=8 docker compose up -d --force-recreate attacker
docker compose logs -f attacker   # watch known/{flag}
```
Each bot visit takes ~60s (rate-limit 3 req/min). `known` accumulates on the
attacker side via the `/leak` beacon.

### Stop and reset
```bash
docker compose down
```
Notes are in-memory, so a restart resets lab state.

### Troubleshooting
- Port `3001` busy: stop the other process or change the host port.
- GUI opens but Chromium tab is blank: restart the `browser` container.
- `.test` names don't resolve in-browser: `docker compose ps`, confirm `lab06-dns` healthy.
- Bot exits immediately: check `FLAG` env matches `^FLAG\{[a-z_]+\}$` (default `FLAG{lumiose_city}`).

### Static checks
```bash
npm test
docker compose config
```

---

## Lab 07 — Next.js Cache Chain

Directory: `lab/lab07-nextjs-cache-chain`

### Requirements
- Docker Engine / Docker Desktop with Compose v2.
- Node.js ≥ 18 for the native-replay tests.

### Start (victim)
```bash
cd lab/lab07-nextjs-cache-chain
docker compose up --build victim
```
The `victim` Next.js app is the target; the cache surface is internal to the app
(see `lab/lab07-nextjs-cache-chain/infra/README.md` — there is no separate proxy
container). Follow the checkpoints in `guide.md`.

### Tests / replay
```bash
cd lab/lab07-nextjs-cache-chain
npm test                       # native replay + regression (Gate 3)
```
`browser-runner` is an optional compose profile used by the test harness; it is
not required for the native replay.

### Stop
```bash
docker compose down
```

---

## Lab 08 — XS-Leak via Redirect Host

Directory: `lab/lab08-xss-leak-redireacts`

### Requirements
- Docker Engine / Docker Desktop with Compose v2.
- Enough memory for the pinned Chromium desktop image.
- No host DNS, `/etc/hosts` edits, VNC client, or host browser extension setup.

### Start
```bash
cd lab/lab08-xss-leak-redireacts
docker compose up --build
```

### Open the GUI
```text
https://127.0.0.1:3001/
```
Accept the local cert warning. The GUI is the pinned LinuxServer Chromium image
via Selkies/nginx; lab traffic originates from Chromium inside Docker.

### Stop and reset
```bash
docker compose down
```

### Troubleshooting
- Port `3001` busy: stop the other process or change only the published host port.
- GUI opens but Chromium shows a stale blank tab: restart the browser container
  (compose starts Chromium with `/tmp/lab08-chromium-profile` to avoid session restore).
- DNS names don't resolve in-browser: `docker compose ps`, confirm `lab08-dns` healthy.

### Static checks
```bash
npm test
docker compose config
```

---

## Lab 09 — HTTP/2 CONNECT

Directory: `lab/lab09-http2-connect`

### Requirements
- Docker Engine with Compose v2.
- No host DNS, `/etc/hosts` edits, or host-published ports (fully internal; only
  the observer writes `capture/capture.pcap` to disk).

### Start
```bash
cd lab/lab09-http2-connect
./script.sh up          # docker compose up -d --build
```
Wait for `lab09-proxy` healthy (admin `/ready` = LIVE), then follow the
checkpoints in [guide.md](../lab/lab09-http2-connect/guide.md).

Web terminal (nothing to install on host):
```text
http://127.0.0.1:7681
```
Opens a shell inside the `attacker` container with `client`, `curl`, `tshark`.
Port publishes on `127.0.0.1` only. The older `docker compose exec attacker ...`
still works as an alternative.

`client` is a **skeleton** you complete (`attacker/attack.go`, 6 TODO blocks;
answers in `docs/CP*.md`). Prebuilt reference: `client-solution`. See "Hoàn thành
exploit" in [guide.md](../lab/lab09-http2-connect/guide.md). Grade with
`LAB09_RUNTIME=1 npm test`.

### Analyse the capture
- In the web terminal:
  `tshark -r /out/capture.pcap -d 'tcp.port==10000,http2' -Y 'http2.headers.method=="CONNECT"' -T fields -e tcp.stream -e http2.streamid`
- Or open `capture/capture.pcap` in Wireshark on the host → **Decode As…** → port
  **10000** → **HTTP2** (h2c on a non-standard port isn't auto-detected).

### Stop and reset
```bash
./script.sh down
rm -f capture/capture.pcap
```

### Tests
```bash
npm test                       # static contract checks (no Docker)
LAB09_RUNTIME=1 npm test       # + runtime isolation + grader (insecure stack up)
LAB09_STACK=secure LAB09_RUNTIME=1 npm test   # + defense contract (secure stack up)
```

### Defense (CP3)
```bash
./script.sh cp3            # RBAC default-deny (config A); same attack now 403
./script.sh secure-strict  # allow_connect:false (config B, root-cause)
```
`cp3`/`secure-strict` switch to the `defense/` proxy (patched Envoy v1.34.13) and
`down` first; `./script.sh down && ./script.sh up` returns to the insecure lab. See
[docs/CP3.md](../lab/lab09-http2-connect/docs/CP3.md).

### Troubleshooting
- `proxy` never healthy: config failed to load — `docker compose logs proxy` for a
  schema/`@type` error.
- `capture.pcap` empty: confirm `lab09-observer` is running (shares the proxy
  network namespace, captures on `eth0`).
- Reproducibility (pinned digests, module versions, reset): see
  [reproducibility.md](../lab/lab09-http2-connect/reproducibility.md).
