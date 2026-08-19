# Reproducibility — Lab 01 Successful Errors

Môi trường pin, một lệnh dựng lại toàn bộ bằng chứng M3.

## Yêu cầu
- Docker + Docker Compose v2
- Node.js ≥ 18 (dùng cho exploit runner + regression gate; không cần `npm install`)

## Pinned environment
- App: `python:3.11-slim@sha256:db3ff2e1800a8581e2c48a27c3995339d47bdf046da21c7627accd3d51053a93`, `flask==3.1.0`, `jinja2==3.1.6` (xem `victim/requirements.txt`).
- Proxy: `nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10`.
- Bind chỉ `127.0.0.1` (victim :5000, defense :5001) — không phơi ra ngoài.

## Cờ per-MSSV (tùy chọn — cá nhân hóa, không phải chống gian lận)
Cờ sinh theo MSSV lúc **build image** (build-arg → `flag_util.make_flag`); cờ khai thác được
cũng chính là cờ `/check` tự chấm. Đây là **tính năng tùy chọn** để mỗi sinh viên có cờ mang
dấu riêng — *không* phải cơ chế xác thực (secret `FLAG_SECRET` công khai trong repo).
```bash
MSSV=2012345 ./script.sh reset   # bake cờ theo MSSV rồi dựng lại
```
Đổi MSSV phải `reset` (build lại), **đừng** truyền `-e MSSV` lúc chạy — file cờ đã bake lúc build.
Không set `MSSV` → mặc định `DEFAULT` (lab vẫn chạy, cổng M3 vẫn xanh).

## Giao diện: site "MangaVerse" là TARGET khai thác bằng Burp
Victim (BE Flask) serve một **web đọc truyện tranh** (`victim/ui/`, SPA) tại `/`. Đây
là một **CTF target**: lỗ hổng SSTI nằm ẩn trong tính năng site; sinh viên dùng **Burp**
tự phát hiện và khai thác. Site KHÔNG có console/hướng dẫn in-app — khai thác làm trong Burp.
```bash
./script.sh up            # dựng victim  → http://localhost:5000/ (site MangaVerse)
./script.sh secure         # dựng bản vá  → http://localhost:5001/ (CÙNG site, backend đã vá)
```
> `:5001` serve **cùng bộ FE** (`defense/ui/` = bản copy của `victim/ui/`) trên backend đã vá.
> **Differential tuần tự:** `:5000` và `:5001` **không chạy đồng thời** (chung compose project —
> `secure` hạ `:5000`). Khai thác trên `:5000` trước, rồi `secure` và gửi lại đúng request
> đó sang `:5001` để thấy không còn rò. Muốn tự động cả hai: `./script.sh regress`.
> **Đồng bộ FE:** sửa `victim/ui/` thì copy lại sang `defense/ui/`.

**Phương pháp: Burp Suite (chính) — curl (fallback).**
1. Trỏ proxy trình duyệt vào Burp (`127.0.0.1:8080`) hoặc dùng Burp embedded browser.
   Target là **HTTP localhost** → **không cần cài CA cert**.
2. Duyệt MangaVerse; các tính năng tự phát request lỗ hổng → xem **Proxy → HTTP history**.

**Điểm khai thác (ẩn trong UX site — lộ trong Burp history):**
- **Ô tìm kiếm** (header) → phát `GET /render?content=` (SSTI không filter). Xem `CP1-Understand.md` → `CP2-Apply.md`.
- **Ô "Xem trước bình luận"** (trang chi tiết) → phát `GET /safe-render?content=` (blacklist).
  Bypass bằng hex/`attr()` để đọc lại flag `task2` xuyên qua bộ lọc. Xem `CP3-Analyze.md`.
- Nộp flag: `GET /check/<task>?flag=…` (gửi trong Burp/curl). Cờ **per-MSSV**: chính cờ bạn rò ra là cờ `/check` chấm `CORRECT` (`task2`/`task3` từ file). `task4` (bypass `FLAG_TASK4` từ env) là **bonus tùy chọn** — không plant ra file, không nằm trong cổng hồi quy tự động (`regress` chỉ assert `errorLeaked` = ssti + rce).

- FE vanilla HTML/CSS/JS (không build step), COPY vào image lúc build → tương thích `read_only`.
- KHÔNG đổi logic endpoint/blacklist/`str(e)`; chấm điểm tự động qua `./script.sh regress` (không phụ thuộc Burp); cổng M3 (`check`, `regress`) vẫn xanh.

## Chạy nhanh
```bash
# Insecure victim
./script.sh up            # dựng victim (127.0.0.1:5000)
./script.sh run           # chạy exploit → evidence/insecure/summary.json (errorLeaked=true)
./script.sh down

# Secure defense
./script.sh secure         # dựng defense (127.0.0.1:5001)
./script.sh run-secure    # chạy exploit → evidence/secure/summary.json (errorLeaked=false)
./script.sh down
```

## Cổng M3 (một lệnh, differential)
```bash
./script.sh regress
```
Tự dựng victim → chạy exploit → assert **rò rỉ**; dựng defense → assert **không rò rỉ**; ghi `evidence/regression/summary.json`; exit≠0 nếu sai kỳ vọng.

## Kiểm tra tĩnh + unit (không cần dựng lâu)
```bash
./script.sh check         # docker compose config + node --test tests/*.test.mjs
```

## Kết quả kỳ vọng

| Target | Endpoint | errorLeaked | Ý nghĩa |
|--------|----------|-------------|---------|
| insecure victim | `:5000` | `true`  | `str(e)` rò rỉ flag/tên engine qua lỗi 500 |
| secure defense  | `:5001` | `false` | `render_template` + generic 500, không rò rỉ |

`evidence/regression/summary.json` phải có `"pass": true`.

## Verdict schema
`evidence/<target>/summary.json`:
```json
{ "target": "...", "timestamp": "<ISO>",
  "verdicts": { "engineLeaked": bool, "sstiLeak": bool, "rceLeak": bool, "bypassLeak": bool },
  "errorLeaked": bool, "expectedLeak": bool, "match": bool }
```
Gate đọc verdict từ summary (không tin exit code) và **từ chối summary cũ** (timestamp < lúc bắt đầu run) để chống false-pass.

## Troubleshooting
- **Port 5000/5001 bận**: dừng tiến trình chiếm cổng hoặc đổi mapping trong compose.
- **nginx không ghi log ra file**: log nằm trên tmpfs; xem bằng `./script.sh logs` / `docker compose logs infra`.
- **Gate treo ở "did not become healthy"**: kiểm tra `docker compose logs victim` — thường do build lỗi requirements.
