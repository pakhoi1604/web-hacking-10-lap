# Dựng môi trường lab — Web Hacking Lab Suite

Hướng dẫn dựng môi trường hợp nhất cho toàn bộ các lab. Phần yêu cầu chung đứng
trước, sau đó mỗi lab một mục riêng. Mọi lệnh đều giả định bạn bắt đầu từ thư mục
gốc của repo và `cd` vào thư mục lab được nêu trong từng mục.

> Ghi chú phạm vi: lab05 và lab10 được bảo trì riêng và không nằm trong tài liệu này.

---

## Yêu cầu chung

- **Docker Engine + Docker Compose v2** — kiểm tra bằng `docker compose version`.
- **Node.js ≥ 18** (khuyến nghị 20+) cho các exploit runner / regression gate.
- **Python 3** (kèm `venv`) cho các lab có gate chạy pytest host-side.
- **curl**, **bash** cho các script checkpoint.
- **(Tùy chọn) OWASP ZAP** để intercept/replay thủ công. Không lab nào bắt buộc dùng
  ZAP, nhưng nếu bạn dùng Docker image của nó thì làm theo hướng dẫn chính thức:
  <https://www.zaproxy.org/docs/docker/about/>.

### Cô lập & đạo đức (áp dụng cho mọi lab)

Chỉ chạy trên localhost / một Docker network riêng tư. Không expose bất kỳ dịch vụ
lab nào ra Internet, và không áp dụng các kỹ thuật của lab lên hệ thống bên ngoài
khi chưa có authorization bằng văn bản. Xem mục "Ethical Use" ở đầu file `guide.md`
của mỗi lab.

### Hostnames

Các lab dùng hostname `.test` sẽ phân giải chúng **bên trong** Docker network của
chính chúng thông qua một dịch vụ CoreDNS/authoritative DNS đi kèm — không cần chỉnh
`/etc/hosts` trên host và không cần thay đổi DNS của host. Ở những lab có publish
port, chúng chỉ bind vào `127.0.0.1`.

---

## Lab 01 — Successful Errors

Thư mục: `lab/lab01-successful-errors`

### Yêu cầu
- Docker + Compose v2.
- Node.js ≥ 18 cho exploit runner + regression gate.
- (Tùy chọn) OWASP ZAP để intercept/replay thủ công — không bắt buộc.

### Hostnames / ports
- Insecure victim: `http://127.0.0.1:5000` (nginx → Flask victim:5000).
- Secure defense:  `http://127.0.0.1:5001` (nginx → Flask defense:5001).
- Cả hai chỉ bind `127.0.0.1`.

### Khởi động
```bash
./script.sh up          # victim
./script.sh up-secure   # defense
```
Compose healthcheck đợi Flask trả 200 trước khi báo healthy; exploit runner cũng poll thêm.

### Dừng và reset
```bash
./script.sh down            # stop victim
./script.sh down-secure     # stop defense
./script.sh reset           # down -v + rebuild victim (wipe state)
./script.sh reset-secure    # down -v + rebuild defense
```

### Nhật ký
Log của nginx nằm trên tmpfs của container (tránh vấn đề quyền ghi trên host):
```bash
./script.sh logs           # victim stack
./script.sh logs-secure    # defense stack
```

---

## Lab 02 — ORM Leak

Thư mục: `lab/lab02-orm-leak`

### Yêu cầu
- Docker + Compose v2.
- Python 3 kèm `venv` — pytest + oracle chạy host-side. `script.sh` tự tạo
  `tests/.venv` từ `tests/requirements.txt` đã pin trong lần chạy đầu tiên.

### Hostnames / ports (chỉ localhost)
- Insecure victim: `http://127.0.0.1:5002` (Django REST, `docker-compose.yml`).
- Secure defense:  `http://127.0.0.1:5003` (Django REST, `docker-compose.secure.yml`).
- Health: `/api/health/`. Search: `/api/stories/search/`, timing: `/api/stories/search/timing/`.

### Khởi động
```bash
./script.sh up          # victim (5002)
./script.sh up-secure   # defense (5003)
```
Compose healthcheck poll `/api/health/` (đợi migrate + seed).

### Dừng và reset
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

Thư mục: `lab/lab03-redirect-loop`

Lab này boot **MangaSync Navigation & State Pipeline** cục bộ qua Docker Compose.
Chỉ chạy trong môi trường được kiểm soát.

### 1. Yêu cầu

```text
Docker
Docker Compose plugin
curl
bash
Python 3
```

Kiểm tra nhanh:

```bash
docker --version
docker compose version
curl --version
python --version
```

Nếu máy bạn dùng `python3` thay vì `python`, hãy tạo alias hoặc điều chỉnh helper
`b64url` trong các test script trước khi chạy.

### 2. Services

| Service | Vai trò | Truy cập từ host |
|---|---|---|
| `victim` | Ứng dụng MangaSync + `/auth/callback` | `http://127.0.0.1:5003` |
| `redirect-server` | Dựng redirect chain bên trong Docker network | Hostname nội bộ `http://redirect-server:5000` |
| `imds-mock` | Instance Metadata Service giả | Chỉ nội bộ tại `169.254.169.254` |
| `minio` | Object storage / S3 giả | Console tại `http://127.0.0.1:9001` |
| `minio-init` | Seed bucket MinIO + dữ liệu mẫu | Không truy cập trực tiếp được |

Các network chính:

```text
lab_public      172.30.0.0/24
cloud_internal  169.254.169.0/24
minio_console   network for the MinIO Console
```

Lưu ý: khi dựng payload / test redirect từ `victim`, hãy dùng hostname nội bộ
`redirect-server`, không phải `localhost` (bên trong container `victim`, `localhost`
chính là container đó).

### 3. Khởi động (Insecure Mode — mặc định)

Chạy foreground (xem log):

```bash
docker compose up --build
```

Chạy nền:

```bash
docker compose up --build -d
```

Kiểm tra app:

```bash
curl http://127.0.0.1:5003/health
```

Các trường mong đợi:

```json
{
  "ok": true,
  "service": "manga-datasync-gateway",
  "mode": "insecure"
}
```

Web UI: `http://127.0.0.1:5003`  —  tài khoản demo `user` / `manga2024`.

### 4. Checkpoint tests (Insecure Mode)

```bash
./tests/test_checkpoints.sh
```

Bao gồm:

```text
CP1: Login flow goes through /auth/callback + return_url.
CP2: Direct IMDS access is blocked.
CP3: Redirect SSRF stays blind until diagnostic state is activated.
CP4: Redirect chain enters diagnostic state.
CP5: Diagnostic chain leaks role in security-credentials/.
CP6: Diagnostic chain leaks the simulated credential.
```

Mong đợi: `[PASS] CP1..CP6`. (README mô tả nhiệm vụ ở CP1–CP5 + phần bonus; script
checkpoint tách phần credential leak thành CP6 để test mịn hơn.)

### 5. MinIO Console (bonus)

```text
http://127.0.0.1:9001
```
Trong luồng học chính, credential này nên được thu thập từ CP4/CP6 trước, rồi dùng
để đăng nhập MinIO nhằm đánh giá tác động của việc rò rỉ credential nội bộ.

### 6. Secure Mode

Secure Mode dùng `docker-compose.secure`, build từ `defense/` thay vì `victim/`.

```bash
docker compose -f docker-compose.secure up --build -d
curl http://127.0.0.1:5003/health          # expect "mode": "secure"
./tests/test_secure.sh
```

`test_secure.sh` xác nhận các response ở secure mode không còn rò rỉ:

```text
FLAG{
AccessKeyId
SecretAccessKey
FakeSessionToken
169.254.169.254
```

### 7. Quay lại Insecure Mode

```bash
docker compose -f docker-compose.secure down
docker compose up --build -d
curl http://127.0.0.1:5003/health          # mode back to "insecure"
```

### 8. Dừng và reset

```bash
docker compose down       # keep volumes
docker compose down -v    # drop volumes (reset MinIO data)
docker compose ps
docker compose logs -f victim
docker compose logs -f redirect-server
docker compose logs -f minio
```

### 9. Troubleshooting

- **Port 5003/9001 bận** — `docker compose ps`, rồi `docker compose down`; nếu vẫn bị
  giữ bởi tiến trình khác, dừng tiến trình đó bằng công cụ của hệ điều hành trước.
- **Docker subnet overlap** (`172.30.0.0/24`, `169.254.169.0/24`) —
  `docker network ls` / `inspect`; gỡ một network cũ thuộc lab bằng
  `docker network rm <name>` khi không container nào còn dùng nó.
- **Health check không `ok: true`** — `docker compose logs victim`, rồi rebuild
  (`docker compose down && docker compose up --build -d`).
- **`python: command not found`** — máy chỉ có `python3`; `alias python=python3`
  trong shell hiện tại, rồi chạy lại test script trong cùng terminal đó.

---

## Lab 04 — Unicode Normalization

Thư mục: `lab/lab04-unicode-normalization`

### Yêu cầu
- Docker + Docker Compose.
- `curl` cho các script checkpoint.
- Node.js 20+ cho unit test cục bộ.

### Insecure mode
```bash
cd lab/lab04-unicode-normalization
docker compose up --build
```
Mở:
- App qua proxy: `http://127.0.0.1:5004/`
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

### Unit test cục bộ (không cần Docker)
```bash
cd lab/lab04-unicode-normalization
node --test tests/*.test.js
```

### Dừng
```bash
docker compose down
# secure cleanup:
docker compose -f docker-compose.yml -f docker-compose.secure.yml down
```

---

## Lab 06 — ETag Length Leak

Thư mục: `lab/lab06-etag-length-leak`

### Yêu cầu
- Docker Engine / Docker Desktop kèm Compose v2.
- Đủ RAM cho Chromium desktop image (`shm_size: 2gb`) + một Chromium bot (Puppeteer).
- Không thay đổi DNS host, không chỉnh `/etc/hosts`, không cần VNC client.

### Khởi động
```bash
cd lab/lab06-etag-length-leak
docker compose up --build
```
Lần chạy đầu sẽ build: victim (Node), attacker (Node), bot (Node + Chromium qua apt),
CoreDNS, và GUI Chromium+noVNC (`infra/novnc`).

### Mở GUI
```text
http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
```
GUI là Chromium chạy bên trong một container, xem qua **noVNC** (client VNC trên
web, hiển thị trên mọi trình duyệt kể cả Chrome). Điều hướng tới:
- `http://bot.test:1337/` — panel Admin Bot để submit URL.
- `http://web.victim.test:3000/` — victim app (CP1 recon).
- `http://attacker.test/` — trang exploit.

Chromium phân giải `.test` qua CoreDNS; các tên khác bị REFUSED (không có Internet).

### Chạy tự động (tùy chọn)
```bash
AUTO_REPORT=1 REPORT_COUNT=8 docker compose up -d --force-recreate attacker
docker compose logs -f attacker   # watch known/{flag}
```
Mỗi lượt bot ghé thăm mất ~60s (rate-limit 3 req/min). `known` tích lũy dần ở phía
attacker thông qua beacon `/leak`.

### Dừng và reset
```bash
docker compose down
```
Notes ở dạng in-memory, nên restart sẽ reset trạng thái lab.

### Xử lý sự cố
- Port `3001` bận: dừng tiến trình kia hoặc đổi host port.
- noVNC báo "Failed to connect" hoặc màn hình trống: bấm **Connect**/reload, hoặc restart container `browser`.
- Tên `.test` không phân giải trong browser: `docker compose ps`, xác nhận `lab06-dns` healthy.
- Bot thoát ngay lập tức: kiểm tra env `FLAG` khớp `^FLAG\{[a-z_]+\}$` (mặc định `FLAG{lumiose_city}`).

### Static checks
```bash
npm test
docker compose config
```

---

## Lab 07 — Next.js Cache Chain

Thư mục: `lab/lab07-nextjs-cache-chain`

### Yêu cầu
- Docker Engine / Docker Desktop kèm Compose v2.
- Node.js ≥ 18 cho các test native-replay.

### Khởi động (victim)
```bash
cd lab/lab07-nextjs-cache-chain
docker compose up --build victim
```
App Next.js `victim` là mục tiêu; cache surface nằm nội bộ trong app (xem
`lab/lab07-nextjs-cache-chain/infra/README.md` — không có container proxy riêng).
Làm theo các checkpoint trong `guide.md`.

### Tests / replay
```bash
cd lab/lab07-nextjs-cache-chain
npm test                       # native replay + regression (Gate 3)
```
`browser-runner` là một compose profile tùy chọn dùng bởi test harness; nó không
bắt buộc cho native replay.

### Dừng
```bash
docker compose down
```

---

## Lab 08 — XS-Leak via Redirect Host

Thư mục: `lab/lab08-xss-leak-redireacts`

### Yêu cầu
- Docker Engine / Docker Desktop kèm Compose v2.
- Đủ bộ nhớ cho Chromium desktop image đã pin.
- Không cần thay đổi DNS host, chỉnh `/etc/hosts`, VNC client, hay cài extension browser trên host.

### Khởi động
```bash
cd lab/lab08-xss-leak-redireacts
docker compose up --build
```

### Mở GUI
```text
https://127.0.0.1:3001/
```
Chấp nhận cảnh báo cert cục bộ. GUI là Chromium image LinuxServer đã pin qua
Selkies/nginx; traffic của lab bắt nguồn từ Chromium bên trong Docker.

### Dừng và reset
```bash
docker compose down
```

### Xử lý sự cố
- Port `3001` bận: dừng tiến trình kia hoặc chỉ đổi host port được publish.
- GUI mở nhưng Chromium hiện tab trắng cũ: restart container browser
  (compose khởi động Chromium với `/tmp/lab08-chromium-profile` để tránh restore session).
- Các tên DNS không phân giải trong browser: `docker compose ps`, xác nhận `lab08-dns` healthy.

### Static checks
```bash
npm test
docker compose config
```

---

## Lab 09 — HTTP/2 CONNECT

Thư mục: `lab/lab09-http2-connect`

### Yêu cầu
- Docker Engine kèm Compose v2.
- Không thay đổi DNS host, chỉnh `/etc/hosts`, hay publish port ra host (hoàn toàn
  nội bộ; chỉ observer ghi `capture/capture.pcap` xuống ổ đĩa).

### Khởi động
```bash
cd lab/lab09-http2-connect
./script.sh up          # docker compose up -d --build
```
Đợi `lab09-proxy` healthy (admin `/ready` = LIVE), rồi làm theo các checkpoint trong
[guide.md](../lab/lab09-http2-connect/guide.md).

Web terminal (không cần cài gì trên host):
```text
http://127.0.0.1:7681
```
Mở một shell bên trong container `attacker` với `client`, `curl`, `tshark`. Port chỉ
publish trên `127.0.0.1`. Cách cũ `docker compose exec attacker ...` vẫn dùng được
như một lựa chọn thay thế.

`client` là một **skeleton** (khung sườn) bạn phải hoàn thiện (`attacker/attack.go`,
6 khối TODO; đáp án trong `docs/CP*.md`). Bản tham chiếu dựng sẵn: `client-solution`.
Xem "Hoàn thành exploit" trong [guide.md](../lab/lab09-http2-connect/guide.md). Chấm
điểm bằng `LAB09_RUNTIME=1 npm test`.

### Phân tích capture
- Trong web terminal:
  `tshark -r /out/capture.pcap -d 'tcp.port==10000,http2' -Y 'http2.headers.method=="CONNECT"' -T fields -e tcp.stream -e http2.streamid`
- Hoặc mở `capture/capture.pcap` bằng Wireshark trên host → **Decode As…** → port
  **10000** → **HTTP2** (h2c trên port phi chuẩn không được tự nhận diện).

### Dừng và reset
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
`cp3`/`secure-strict` chuyển sang proxy `defense/` (Envoy v1.34.13 đã vá) và `down`
trước; `./script.sh down && ./script.sh up` đưa về lại lab insecure. Xem
[docs/CP3.md](../lab/lab09-http2-connect/docs/CP3.md).

### Xử lý sự cố
- `proxy` không bao giờ healthy: config nạp thất bại — `docker compose logs proxy` để
  xem lỗi schema/`@type`.
- `capture.pcap` rỗng: xác nhận `lab09-observer` đang chạy (chia sẻ network namespace
  của proxy, capture trên `eth0`).
- Reproducibility (pinned digest, phiên bản module, reset): xem
  [reproducibility.md](../lab/lab09-http2-connect/reproducibility.md).
