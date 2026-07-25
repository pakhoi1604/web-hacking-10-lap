# CP3 — Bản vá: đóng oracle ETag-length

## Sinh viên học được gì

- Vì sao **bỏ validator phụ thuộc kích thước** (ETag) + `no-store` đóng lỗ **tại nguồn**, còn `SameSite=Strict` là **phòng thủ theo tầng** — và vì sao Strict chỉ có tác dụng vì attacker cross-site.
- Cách **tự chứng minh** một bản vá thật sự chặn được exploit: chạy lại nguyên CP2 và thấy nó **rò 0 ký tự**, chứ không chỉ "đọc header thấy khác".
- Vì sao phải fix ở nguồn, không nên chỉ dựa vào một lớp.

Kết thúc CP3 bạn phải trả lời được: *"mỗi lớp vá chặn đúng mắt xích nào của chuỗi CP2, và nếu bỏ đi một lớp thì exploit có sống lại không?"*

---

## 1. Xác nhận bản vá — mỗi lớp chặn mắt xích nào

Bản vá là bản copy của victim (`defense/`, **giữ nguyên UI + hành vi**), chỉ thêm ba lớp trong `defense/index.js`. Mỗi lớp neo vào một mắt xích của chuỗi CP2:

| Lớp | Ở đâu (`defense/index.js`) | Chặn mắt xích nào của CP2 |
| --- | --- | --- |
| **L1 — tắt ETag** | `.set("etag", false)` | Không còn validator size-hex → không có `If-None-Match` → mất luôn chênh 1 byte → không đẩy được request tới **431** |
| **L2 — `no-store`** | middleware `res.setHeader("Cache-Control","no-store")` | Browser không lưu/không revalidate → **không bao giờ** gửi conditional request |
| **L3 — `SameSite=Strict`** | `session({ cookie: { sameSite: "strict" } })` | Điều hướng oracle (GET top-level) và CSRF `POST /new` cross-site **không mang cookie bot** → attacker đo một session ẩn danh, không có flag note |

Vì sao **fix nguồn (L1+L2) là chính**: nó xoá kênh phụ ngay cả khi attacker **cùng site**. `SameSite=Strict` (L3) chỉ hiệu quả vì `attacker.test` ≠ `web.victim.test` là **cross-site thật** — nếu cùng site, Strict vô dụng (đó đúng là lỗi của bản lab cũ). Ba lớp = phòng thủ theo tầng.

Chuẩn bị:

```bash
cd lab/lab06-etag-length-leak
docker compose -f docker-compose.yml -f docker-compose.secure.yml up -d --build
docker compose ps            # `web` giờ build từ ./defense
```

---

## 2. Payload — chạy lại đúng exploit CP2, không sửa gì

Không có payload mới. Bằng chứng của một bản vá tốt là **exploit CP2 y nguyên** trở nên vô hại. Chạy lại driver trỏ vào bản solution:

```bash
AUTO_REPORT=1 REPORT_COUNT=2 EXPLOIT_PATH=/solution \
  docker compose -f docker-compose.yml -f docker-compose.secure.yml up -d --force-recreate attacker
docker compose logs -f attacker
```

Điều gì xảy ra bên trong (vì sao rò 0 ký tự):

- `got431` vẫn chạy binary search, nhưng **không còn `If-None-Match`** → kích thước request không phụ thuộc kích thước response → mọi ứng viên cho **cùng** kết quả như baseline → không ký tự nào gây 431 "trúng".
- Thêm nữa, `SameSite=Strict` khiến điều hướng cross-site đo một **session ẩn danh** (không flag note), và CSRF `POST /new` không vào được session bot → `prepare` nhồi nhầm chỗ.
- Vòng lặp không tìm được ký tự nào → thoát ngay → gửi `/flag` với giá trị rỗng `FLAG{}`.

---

## 3. Kết quả — before/after chứng minh điều gì

Header (kiểm nhanh từ trong network):

```http
HTTP/1.1 200 OK
Cache-Control: no-store
Set-Cookie: connect.sid=…; HttpOnly; SameSite=Strict
```
Không có header `ETag`.

Bảng kiểm PASS:

| Kiểm tra | Vulnerable (`victim/`) | Patched (`defense/`) | Chứng minh điều gì |
| --- | --- | --- | --- |
| Header `ETag` | có `W/"…"` | **không** | mất primitive size-hex |
| `Cache-Control` | (không set) | `no-store` | không revalidate → không If-None-Match |
| Cookie cross-site | Lax (được gửi) | Strict (**không** gửi) | oracle đo session ẩn danh |
| Beacon `/leak` | `FLAG{l}…FLAG{lumiose_city}` | **0** beacon | không rò ký tự nào |
| Beacon `/flag` | `FLAG{lumiose_city}` | `FLAG{}` (rỗng) | exploit vô hại |
| DEBUG rows | có tín hiệu phân biệt | có rows nhưng **không** tín hiệu | attacker chạy nhưng đo được số 0 |

**Đối chứng — bỏ từng lớp thì sao (để hiểu vì sao cần đủ):**

- Bỏ L1+L2, chỉ giữ L3 (Strict): oracle cross-site chết vì không có cookie — **nhưng** một attacker *cùng site* sẽ sống lại. Nên fix nguồn quan trọng hơn.
- Bỏ L3, giữ L1+L2: không còn ETag/If-None-Match → không có chênh 1 byte → oracle chết ngay cả khi cookie vẫn đi. Đây là lý do L1+L2 là tuyến chính.
- Sai lầm thường gặp: dùng `no-cache` thay `no-store`. `no-cache` **vẫn cho lưu** và revalidate → `If-None-Match` vẫn đi → chưa đóng lỗ.

Ý nghĩa: validator dùng cho cache là tính năng hữu ích, nhưng khi giá trị/độ dài của nó **phụ thuộc trạng thái riêng tư**, nó thành kênh phụ. Vá đúng = **không để metadata cache mã hoá trạng thái riêng tư**, không phải chỉ chặn một đường đi cụ thể.

---

## Bài nộp và kết luận

Nộp: header bản vá (`no-store`, không ETag, cookie Strict); log attacker khi chạy CP2 solution vào bản vá cho thấy **0 beacon `/leak`** và `/flag` = `FLAG{}`; kèm một câu kết **giải thích tại sao**: bỏ ETag + `no-store` xoá chênh-lệch-1-byte của `If-None-Match` (mắt xích tạo 431) ngay tại nguồn, còn `SameSite=Strict` cắt cookie ở điều hướng cross-site như một lớp phòng thủ phụ thuộc topology — nên attacker chạy đủ oracle nhưng đo được số 0.

## Hồi quy tự động (M3)

Toàn bộ đối chứng insecure/secure ở trên được đóng gói thành **một lệnh** với môi trường pin:

```bash
./script.sh regression        # = npm run regression
```

Nó chạy exploit CP2 (`/solution`, `FLAG=FLAG{a}`) lên bản lỗ hổng rồi bản vá, ghi `evidence/regression/summary.json` (`vulnerable: leaked=true`, `patched: leaked=false`, kèm digest node + version puppeteer). `npm test` guard artifact này (`tests/evidence-contract.test.js`). Xem `reproducibility.md`.

## Khôi phục bản lỗ hổng (để tiếp tục học)

```bash
docker compose up -d --build web      # web trở lại build từ ./victim
```
