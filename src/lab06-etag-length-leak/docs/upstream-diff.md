# Đối chiếu với repo gốc (impossible-leak)

Nguồn: `github.com/arkark/my-ctf-challenges` → `challenges/202512_SECCON_CTF_14_Quals/web/impossible-leak`.

## Giữ verbatim (cơ chế lõi không đổi)

| Thành phần | Ghi chú |
|---|---|
| `victim/index.js` | Port từ `challenge/web/index.js`: Express + express-session, filter `note.includes(query)`, `POST /new`, **ETag mặc định**, không Cache-Control, cookie không set sameSite. |
| `victim/views/index.ejs` | Đã **style lại** (inline CSS, header/card) cho UI đẹp hơn; **giữ nguyên byte-for-byte khối `<ul><li>`** (indentation mà `part` của exploit dựa vào). Body rỗng tăng 443 → 2496 (vẫn < 0x1000). |
| `infra/bot/index.js`, `infra/bot/conf.js` | Port từ `challenge/bot`: `browserContext` cô lập, tạo flag note, `sleep(60s)`, rate-limit 3/phút, args Chromium (`--jitless`, `--no-sandbox`…). Đặt trong `infra/bot/` — bot là **admin nạn nhân** (hạ tầng cố định), không phải attacker; nằm cạnh `infra/dns/`, ngoài scope sinh viên (top-level: victim/attacker/infra/tests/docs). |
| `attacker/index.js` | Port từ `solution/index.js` (fastify): `/`, `/debug`, `/leak`, `/flag`. |
| `attacker/public/index.solution.html` | Port verbatim từ `solution/index.html`: `prepare`/`got431`/`getThreshold`, oracle `history.length`. Chỉ chỉnh `initialLen` (443 → 2496) cho khớp trang victim đã style. |

## Đã đổi (có chủ đích)

| Điểm | Gốc | Lab | Lý do |
|---|---|---|---|
| Topology | attacker external (`attacker.example.com`) | `attacker.test` vs `victim.test` qua CoreDNS, network `internal: true` | Self-contained cross-site, không cần Internet. |
| Điều khiển browser | không có GUI | thêm Chromium GUI (noVNC) `127.0.0.1:3001` | Học viên trinh sát/quan sát trực tiếp trong container. |
| Flag | `SECCON{lumiose_city}`, regex `^SECCON\{[a-z_]+\}$` | `FLAG{lumiose_city}`, regex `^FLAG\{[a-z_]+\}$` | Theo yêu cầu lab. |
| `appUrl` bot | `http://web:3000` | `http://victim.test` | Trỏ domain cross-site nội bộ. |
| `BASE_URL` exploit | `http://web:3000` | `http://victim.test` | Như trên. |
| Cổng attacker | 8080 (solver) | 80 (vhost `attacker.test`) | Đồng bộ với DNS/topology. |
| Auto-report | luôn chạy khi start | gated bởi env `AUTO_REPORT` (mặc định off) | Tránh spam bot khi boot; học viên chủ động lái. |
| bot view CSS | CDN pico | bỏ CDN | Network internal chặn Internet. |
| `/healthz` | không có | thêm ở victim/attacker/bot | Cho compose healthcheck. |
| Exploit skeleton | chỉ có solver hoàn chỉnh | thêm `attacker/public/index.html` (skeleton 4 TODO block) phục vụ tại `/`; solution tại `/solution` | Pattern dạy học kiểu lab09: sinh viên tự điền, đối chiếu bản chạy sẵn. |

## Bản vá (thêm ở lab, không có trong repo gốc CTF)

- `defense/` = copy của `victim/` (giữ UI + hành vi) vá 3 lớp: L1 tắt ETag, L2 `Cache-Control: no-store`, L3 cookie `SameSite=Strict`. Xem `docs/CP4-Evaluate.md`.
- `docker-compose.secure.yml` swap `web` → build `./defense`. Chạy lại CP2 solution vào bản vá → rò **0** ký tự (`/flag` = `FLAG{}`).

## Mở rộng dạy học (không có trong repo gốc CTF)

**Biến thể B — GET/điều hướng top-level, reflected `rpad`** (`attacker/public/getnav.html`, phục vụ tại `/getnav`).

| Thành phần | Ghi chú |
|---|---|
| `victim/index.js` + `views/index.ejs` | Thêm param GET `rpad` reflect (HTML-escaped, capped 4096) làm lever kích-thước-response qua GET. **Không** đụng filter `note.includes(query)` hay cách render `<li>`; **`pad` (request-only) và toàn bộ biến thể A giữ nguyên**. |
| `attacker/public/getnav.html` | Bản exploit chạy được của B: bỏ `POST /new`/`prepare`/`createNote`, nhồi response bằng `rpad`, tái dùng oracle `history.length`/431 qua **điều hướng top-level GET**. |
| `attacker/index.js` | Thêm route `/getnav`; `EXPLOIT_PATH=/getnav` để lái bot vào B. |

Mục đích: cho sinh viên thấy trực tiếp **cross-site POST (Lax chặn, trừ cửa 2 phút) vs cross-site top-level GET (Lax vẫn gửi cookie)** — B tàng hình (không trồng note) và không giới hạn 2 phút. Phân tích A vs B: `docs/CP3-Analyze.md` (Câu hỏi 5). Bản vá CP4 (L1/L2/L3) **chặn cả B**; L3 (`SameSite=Strict`) nhắm đúng kênh GET-nav của B.

## Bằng chứng chạy thật

- 431 boundary (HTTP): pad ~16380 byte → 431 (giới hạn header Node ~16 KiB).
- Empty page (styled) = 2496 byte = `0x9c0` (< 0x1000; `initialLen=2496` trong exploit). *Trang victim đã style lại (inline CSS) trong ngân sách byte; khối `<ul><li>` giữ nguyên nên `part` không đổi.*
- End-to-end: bot rò `FLAG{lumiose_city}` cross-site từ `attacker.test`, attacker log `{ flag: 'FLAG{lumiose_city}' }`.
