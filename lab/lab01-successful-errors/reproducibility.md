# Reproducibility — Lab 01 Successful Errors

Môi trường pin, một lệnh dựng lại toàn bộ bằng chứng M3.

## Yêu cầu
- Docker + Docker Compose v2
- Node.js ≥ 18 (dùng cho exploit runner + regression gate; không cần `npm install`)

## Pinned environment
- App: `python:3.11-slim@sha256:db3ff2e1800a8581e2c48a27c3995339d47bdf046da21c7627accd3d51053a93`, `flask==3.1.0`, `jinja2==3.1.6` (xem `victim/requirements.txt`).
- Proxy: `nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10`.
- Bind chỉ `127.0.0.1` (victim :5000, defense :5001) — không phơi ra ngoài.

## Giao diện: site "MangaVerse" (victim cấu hình sai) + trang Guide
Victim (BE Flask) serve một **web đọc truyện tranh** tĩnh (`victim/ui/`, SPA) tại
`/` — same-origin với các endpoint khai thác. Đây là victim để thực hành kiểu CTF:
lỗ hổng SSTI nằm ẩn trong tính năng site, sinh viên tự đi tìm.
```bash
./script.sh up            # dựng victim → mở http://localhost:5000/ (site MangaVerse)
./script.sh up-secure     # dựng bản vá  → http://localhost:5001/ (CÙNG site MangaVerse, backend đã vá)
```
> `:5001` serve **cùng bộ FE** (`defense/ui/` = bản copy của `victim/ui/`) trên backend
> đã vá: cùng payload ở ô search/bình luận trả 200 escaped hoặc 500 generic — **không rò rỉ**.
> Mở song song `:5000` và `:5001`, chạy cùng payload để thấy differential rõ ràng.

**Điểm khai thác (ẩn trong UX site):**
- **Ô tìm kiếm** (header) → gọi `/render`. Gõ truyện thường → ra kết quả bình thường;
  gõ payload SSTI → hiện **trang lỗi 500** rò rỉ trace/flag (kênh khai thác — blind SSTI).
- **Ô "Xem trước bình luận"** (trang chi tiết truyện) → gọi `/safe-render` (blacklist).
  Từ khóa cấm → 403; payload hex-bypass + "Thẻ đính kèm" = `FLAG_TASK4` → rò rỉ flag Task 4.

**Trang Guide** (`http://localhost:5000/#/guide`, link kín đáo ở footer): hướng dẫn 4
bước (Định vị → Hiểu → Khai thác → Vá) + **lab console** (preset T1–T4, checklist,
nộp flag `/check/<task>`, diff + differential victim↔defense). Tiến độ dùng chung với
các surface site (localStorage).

- FE vanilla HTML/CSS/JS (không build step), COPY vào image lúc build → tương thích `read_only`.
- KHÔNG đổi logic endpoint/blacklist/`str(e)`; cổng M3 (`check`, `regress`) vẫn xanh.

## Chạy nhanh
```bash
# Insecure victim
./script.sh up            # dựng victim (127.0.0.1:5000)
./script.sh run           # chạy exploit → evidence/insecure/summary.json (errorLeaked=true)
./script.sh down

# Secure defense
./script.sh up-secure     # dựng defense (127.0.0.1:5001)
./script.sh run-secure    # chạy exploit → evidence/secure/summary.json (errorLeaked=false)
./script.sh down-secure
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
