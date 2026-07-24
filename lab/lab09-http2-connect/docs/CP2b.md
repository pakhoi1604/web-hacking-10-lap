# CP2b — Oracle mở / đóng / nghẽn

## Mục tiêu

Xây oracle phân loại kết quả dò cổng qua tunnel thành ba nhánh phân biệt được,
và chứng minh nhánh **nghẽn** thực sự xảy ra (không vacuous) chứ không bị ghi
nhầm thành **đóng**.

## Chuẩn bị

```bash
cd lab/lab09-http2-connect
./script.sh up
docker compose ps            # chờ proxy = healthy
```

`attacker/targets.txt` cố ý có **4** đích (> cap `MAX_CONCURRENT_STREAMS=2`) để
kích được nhánh nghẽn:

```text
internal-a:80     # có listener -> mở
internal-a:9999   # không listener -> đóng (refuse tức thì)
internal-a:81     # không listener -> đóng
internal-a:82     # không listener -> đóng
```

## Bước 1 — Nhánh mở và đóng (scan tôn trọng cap)

```bash
docker compose exec attacker client -mode scan
```

Output mong đợi:

```text
# connected h2c to proxy:10000 ; server MAX_CONCURRENT_STREAMS=2
internal-a:80          open       status 200
internal-a:9999        closed     status 503
internal-a:81          closed     status 503
internal-a:82          closed     status 503
```

Chế độ `scan` gửi theo từng đợt ≤ `MAX_CONCURRENT_STREAMS` nên **không tự** trip
nhánh nghẽn — bảng mở/đóng sạch. Sau khi phân loại mỗi stream, client gửi
`RST_STREAM(CANCEL)` để giải phóng slot một cách xác định (một stream half-closed
vẫn tính vào cap theo RFC 7540 §5.1.2), nên đợt sau không vô tình vượt cap.

Phân biệt **đóng** với **nghẽn**: cổng đóng ở đây là **refuse tức thì** →
`internal-a` không có listener ở 9999/81/82 → TCP connection-refused → Envoy trả
`:status 503` ngay. Không dùng cổng firewall-DROP: drop sẽ timeout và trông giống
nghẽn.

| Đích | Tín hiệu | Nhánh |
| --- | --- | --- |
| `internal-a:80` | `:status 200` | mở |
| `internal-a:9999/81/82` | `:status 503` (refuse tức thì) | đóng |

## Bước 2 — Nhánh nghẽn (chủ ý vượt cap)

```bash
docker compose exec attacker client -mode throttle
```

Output mong đợi:

```text
# connected h2c to proxy:10000 ; server MAX_CONCURRENT_STREAMS=2
# bursting 4 concurrent CONNECT to internal-a:80 (cap=2)
internal-a:80          throttled  connection torn down: exceeded MAX_CONCURRENT_STREAMS=2 (respect cap & retry; NOT closed)
...
```

Quan sát tín hiệu thật của proxy: trên **Envoy v1.34** (bản pin trong lab), khi
client mở nhiều stream hơn `MAX_CONCURRENT_STREAMS` đã quảng bá, Envoy coi đó là
vi phạm protocol phía downstream và **đóng toàn bộ kết nối** — không có
`RST_STREAM REFUSED_STREAM` per-stream, cũng không có GOAWAY frame; ngay cả các
stream trong cap cũng mất.

Kiểm chứng bằng frame trace:

```bash
docker compose exec -e LAB09_DEBUG=1 attacker client -mode throttle -n 3
```

Sẽ thấy client đọc `WINDOW_UPDATE`, `SETTINGS ACK` rồi `EOF` — không frame
`RST_STREAM`/`GOAWAY` nào trước khi đóng.

Client vì thế phân loại teardown là **throttled** (back-pressure, phải retry),
không phải **closed**. Nó vẫn map `REFUSED_STREAM` và `ENHANCE_YOUR_CALM` per-
stream thành *throttled* cho các proxy khác có phát tín hiệu đó.

> Ghi chú: đường circuit-breaker của Envoy (giới hạn upstream) lại trả `503` —
> trùng dạng với cổng đóng ở nhánh mở/đóng. Vì thế nhánh nghẽn ổn định và phân
> biệt được ở đây là teardown kết nối, không phải `503`.

| Kiểm tra | PASS cần thấy |
| --- | --- |
| Ba nhánh đều quan sát được | mở (200), đóng (503 refuse), nghẽn (teardown) |
| Nghẽn ≠ đóng | stream mất do vượt cap **không** bị ghi là "đóng" |
| Scan tôn trọng cap | scan thường không tự trip nghẽn |

## Bài nộp và kết luận

Nộp bảng phân loại `open`/`closed`/`throttled` cho từng đích kèm tín hiệu quan
sát, và mô tả chính xác cách Envoy phản ứng khi vượt `MAX_CONCURRENT_STREAMS`
(đóng kết nối). Kết luận: một scanner phải đọc cap từ `SETTINGS`, pipeline trong
cap và reconnect/retry; ghi nhầm các stream nghẽn thành "đóng" sẽ làm sai kết quả
dò cổng.

## Kết quả âm

Nếu không kích được nhánh nghẽn (ví dụ proxy khác chỉ RST per-stream), ghi kết
quả âm cho nhánh đó và mô tả tín hiệu thực tế. Không nới `MAX_CONCURRENT_STREAMS`
để né việc trình diễn.
