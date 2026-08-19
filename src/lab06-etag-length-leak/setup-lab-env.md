# Lab06 Setup

## Yêu cầu

- Docker Engine hoặc Docker Desktop kèm Compose v2.
- Đủ RAM cho image Chromium desktop (`shm_size: 2gb`) + 1 bot Chromium (Puppeteer).
- Không cần chỉnh DNS host, không cần sửa file hosts, không cần VNC client.

## Khởi động

```bash
cd lab/lab06-etag-length-leak
docker compose up --build
```

Lần đầu sẽ build: victim (Node), attacker (Node), bot (Node + Chromium qua apt), CoreDNS, và GUI Chromium+noVNC (`infra/novnc`).

## Mở GUI

```text
http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
```

GUI là Chromium chạy trong container, xem qua **noVNC** (client VNC trên web,
hiển thị trên mọi trình duyệt — Chrome/Chromium/Firefox/Safari). Trong GUI, điều hướng tới:

- `http://bot.test:1337/` — bảng Admin Bot để nộp URL.
- `http://victim.test/` — victim app (trinh sát CP1).
- `http://attacker.test/` — trang exploit.

Chromium trong container phân giải `.test` qua CoreDNS; các tên khác bị REFUSED (không có Internet).

## Chạy tự động (tùy chọn)

Attacker có thể tự lái bot để rò hết flag:

```bash
AUTO_REPORT=1 REPORT_COUNT=8 docker compose up -d --force-recreate attacker
docker compose logs -f attacker   # theo dõi known/{flag}
```

Mỗi lần bot ghé kéo dài ~60s (rate-limit 3 request/phút). `known` tích lũy phía attacker qua beacon `/leak`.

## Dừng và reset

```bash
docker compose down
```

Notes lưu in-memory nên restart là reset trạng thái lab.

## Xử lý sự cố

- Cổng `3001` bận: dừng tiến trình khác hoặc đổi cổng host.
- noVNC báo "Failed to connect" hoặc màn hình trống: bấm **Connect**/reload, hoặc restart container `browser`.
- Tên `.test` không phân giải trong browser: `docker compose ps`, xác nhận `lab06-dns` healthy.
- Bot exit ngay: kiểm `FLAG` env đúng dạng `^FLAG\{[a-z_]+\}$` (mặc định `FLAG{lumiose_city}`).

## Kiểm tra tĩnh

```bash
npm test
docker compose config
```
