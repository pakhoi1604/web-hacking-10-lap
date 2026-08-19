# CP4 — Đánh giá: vá tận gốc & chứng minh oracle đã chết

> Lab: `lab06-etag-length-leak` · Bản vá: `defense/index.js` (giữ nguyên UI + hành vi Notes)
> Bloom: Đánh giá (Evaluate) · Thời lượng: 40–60 phút · Công cụ: DevTools/Network + `./script.sh`
> Cần trước: `CP3-Analyze.md` — và còn giữ exploit CP2 (`/solution`) chạy được để làm mũi đối chứng.
> An toàn: Lab chỉ chạy cục bộ trong Docker. Flag là giả. Phần differential không phụ thuộc giá trị cờ cụ thể — chỉ cần victim rò, defense im.

---

## Nhắc lại: ta đang vá cái gì?

Trước khi vá, phải gọi tên rõ các mắt xích đã khiến chuỗi CP2 khai thác được. Bản vá sẽ nhắm vào từng cái:

1. **Validator phụ thuộc kích thước.** ETag mặc định của Express mã hoá byte-length ở hệ 16 → body vượt `0x1000` làm `If-None-Match` dài thêm 1 byte (primitive CP1).
2. **Browser tự cache + revalidate.** Không set `Cache-Control` → lần nav 2 gửi lại conditional request mang chênh 1 byte đó.
3. **Cookie Lax mang được session bot.** `attacker.test` ≠ `victim.test` là cross-site thật, nhưng Lax + ngoại lệ Lax-POST-2min vẫn cho điều hướng/`POST /new` mang cookie bot.

Hết CP4, bạn phải tự trả lời được hai câu:

1. Mỗi lớp vá đóng đúng mắt xích nào trong chuỗi CP2, và nếu bỏ một lớp thì exploit có sống lại không?
2. Vì sao bằng chứng differential (cùng exploit: victim rò / defense im) thuyết phục hơn việc đọc code?

---

## Câu hỏi 1 — Vá thế nào cho đúng gốc (không phải chỉ chặn một đường đi)?

Bản vá là bản copy của victim (`defense/`, **giữ nguyên UI + hành vi**), chỉ thêm ba lớp trong `defense/index.js`. Mỗi lớp neo vào một mắt xích của chuỗi CP2 — hãy hiểu mỗi lớp đóng cái gì.

| Lớp | Ở đâu (`defense/index.js`) | Chặn mắt xích nào của CP2 |
| --- | --- | --- |
| **L1 — tắt ETag** | `.set("etag", false)` | Không còn validator size-hex → không có `If-None-Match` → mất luôn chênh 1 byte → không đẩy được request tới **431** |
| **L2 — `no-store`** | middleware `res.setHeader("Cache-Control","no-store")` | Browser không lưu / không revalidate → **không bao giờ** gửi conditional request |
| **L3 — `SameSite=Strict`** | `session({ cookie: { sameSite: "strict" } })` | Điều hướng oracle (GET top-level) và CSRF `POST /new` cross-site **không mang cookie bot** → attacker đo một session ẩn danh, không có flag note |

Vì sao **fix nguồn (L1+L2) là chính**: nó xoá kênh phụ ngay cả khi attacker **cùng site**. `SameSite=Strict` (L3) chỉ hiệu quả vì `attacker.test` ≠ `victim.test` là cross-site thật — nếu cùng site, Strict vô dụng. Ba lớp = phòng thủ theo tầng, nhưng trọng tâm là cắt gốc (L1+L2), không phải vá mép.

> Sai lầm thường gặp: dùng `no-cache` thay `no-store`. `no-cache` **vẫn cho lưu** và revalidate → `If-None-Match` vẫn đi → chưa đóng lỗ. Phải `no-store`.

Chuẩn bị bản vá:

```bash
cd lab/lab06-etag-length-leak
docker compose -f docker-compose.yml -f docker-compose.secure.yml up -d --build
docker compose ps            # `web` giờ build từ ./defense
```

---

## Câu hỏi 2 — Chứng minh đã vá: chạy lại đúng exploit CP2, không sửa gì

Điểm mấu chốt về phương pháp: "đọc code thấy đã sửa" không phải là bằng chứng. Bằng chứng thuyết phục là **differential** — lấy đúng exploit đã rò flag ở victim, chạy y nguyên vào bản vá, và cho thấy nó **rò 0 ký tự**. Không có payload mới.

```bash
AUTO_REPORT=1 REPORT_COUNT=2 EXPLOIT_PATH=/solution \
  docker compose -f docker-compose.yml -f docker-compose.secure.yml up -d --force-recreate attacker
docker compose logs -f attacker
```

> Dự đoán trước khi thử. Với ETag đã tắt, `got431` vẫn chạy binary search — nhưng mọi ứng viên cho ra kết quả gì so với baseline?

Điều gì xảy ra bên trong (vì sao rò 0 ký tự):

- `got431` vẫn chạy, nhưng **không còn `If-None-Match`** → kích thước request không phụ thuộc kích thước response → mọi ứng viên cho **cùng** kết quả như baseline → không ký tự nào gây 431 "trúng".
- Thêm nữa, `SameSite=Strict` khiến điều hướng cross-site đo một **session ẩn danh** (không flag note), và CSRF `POST /new` không vào được session bot → `prepare` nhồi nhầm chỗ.
- Vòng lặp không tìm được ký tự nào → thoát ngay → gửi `/flag` với giá trị rỗng `FLAG{}`.

Header bản vá (kiểm nhanh từ Network):

```http
HTTP/1.1 200 OK
Cache-Control: no-store
Set-Cookie: connect.sid=…; HttpOnly; SameSite=Strict
```
Không có header `ETag`.

Bảng kiểm PASS — before/after chứng minh điều gì:

| Kiểm tra | Vulnerable (`victim/`) | Patched (`defense/`) | Chứng minh điều gì |
| --- | --- | --- | --- |
| Header `ETag` | có `W/"…"` | **không** | mất primitive size-hex |
| `Cache-Control` | (không set) | `no-store` | không revalidate → không `If-None-Match` |
| Cookie cross-site | Lax (được gửi) | Strict (**không** gửi) | oracle đo session ẩn danh |
| Beacon `/leak` | `FLAG{l}…FLAG{lumiose_city}` | **0** beacon | không rò ký tự nào |
| Beacon `/flag` | `FLAG{lumiose_city}` | `FLAG{}` (rỗng) | exploit vô hại |
| DEBUG rows | có tín hiệu phân biệt | có rows nhưng **không** tín hiệu | attacker chạy nhưng đo được số 0 |

**Đối chứng — bỏ từng lớp thì sao (để hiểu vì sao cần đủ):**

- Bỏ L1+L2, chỉ giữ L3 (Strict): oracle cross-site chết vì không có cookie — **nhưng** một attacker *cùng site* sẽ sống lại. Nên fix nguồn quan trọng hơn.
- Bỏ L3, giữ L1+L2: không còn ETag/`If-None-Match` → không có chênh 1 byte → oracle chết ngay cả khi cookie vẫn đi. Đây là lý do L1+L2 là tuyến chính.

> Lưu ý phương pháp — chỗ Hội đồng dễ chọc. Khi dựng bản vá bạn thay đổi nhiều hơn một biến (code khác, có thể cả build). Người hoài nghi sẽ hỏi: biết đâu defense im vì lý do môi trường? Để bằng chứng chặt, nói rõ trong báo cáo rằng hai build chỉ khác ở **mã ứng dụng** — cùng base image, cùng dữ liệu mẫu, chỉ `index.js` đổi ba lớp. Có vậy mới quy khác biệt hành vi về đúng nguyên nhân là bản vá.

Chốt Câu hỏi 2: differential biến "tôi tin là đã vá" thành "cùng một exploit, victim thủng còn defense đỡ được" — quan sát được, lặp lại được, và tự động hoá được.

---

## Bài nộp (CP4)

Nộp đủ hai bằng chứng:

1. Header bản vá (`no-store`, không `ETag`, cookie `Strict`) so với header victim.
2. Log attacker khi chạy CP2 `/solution` vào bản vá: **0 beacon `/leak`** và `/flag` = `FLAG{}`.

Kèm đoạn giải thích "tại sao" (4–5 câu): bỏ ETag + `no-store` xoá chênh-lệch-1-byte của `If-None-Match` (mắt xích tạo `431`) ngay tại nguồn, còn `SameSite=Strict` cắt cookie ở điều hướng cross-site như một lớp phụ thuộc topology — nên attacker chạy đủ oracle nhưng đo được số 0. Ánh xạ mỗi lớp với mỗi mắt xích; một bài chỉ "đọc diff thấy đã sửa" mà không có differential thì chưa đạt.

## Hồi quy tự động (M3)

Toàn bộ đối chứng insecure/secure ở trên được đóng gói thành **một lệnh** với môi trường pin:

```bash
./script.sh regression        # = npm run regression
```

Nó chạy exploit CP2 (`/solution`, `FLAG=FLAG{a}`) lên bản lỗ hổng rồi bản vá, ghi `evidence/regression/summary.json` (`vulnerable: leaked=true`, `patched: leaked=false`, kèm digest node + version puppeteer). `npm test` guard artifact này (`tests/evidence-contract.test.js`). Nếu ai đó sau này vô tình bật lại ETag hay bỏ `no-store`, vế "defense chặn" sẽ gãy và gate báo đỏ. Xem `reproducibility.md`.

## Khôi phục bản lỗ hổng (để tiếp tục học)

```bash
docker compose up -d --build web      # web trở lại build từ ./victim
```

---

## Câu hỏi thảo luận (CP4)

1. `no-cache` khác `no-store` thế nào, và vì sao chỉ một trong hai đóng được lỗ này? (Gợi ý: cái nào vẫn cho browser lưu + revalidate?)
2. Nếu chỉ áp L3 (`SameSite=Strict`) mà quên L1+L2, hệ còn khai thác được không, và bởi ai? (Gợi ý: attacker cùng site.)
3. Regression gate ngăn được kiểu hồi quy nào nếu ai đó vô tình bật lại ETag? Gate sẽ đỏ ở vế "victim rò" hay "defense chặn"?
