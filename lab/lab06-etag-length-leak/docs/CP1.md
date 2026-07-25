# CP1 — ETag rò rỉ độ dài (trinh sát primitive)

## Sinh viên học được gì

- Vì sao một **weak ETag mặc định** của Express (`W/"<size_hex>-<hash>"`) lại **rò kích thước** response, dù bạn không đọc được nội dung.
- Điều đó bắt nguồn từ **tính chất giao thức HTTP** (validator + revalidation) chứ không phải một "bug" — và vì sao chênh lệch **1 byte** ở ranh giới hex là đủ làm kênh phụ.
- Cách dùng DevTools để **tự chứng minh** ETag đổi độ dài theo kích thước body, không tin miệng.

Kết thúc CP1 bạn phải trả lời được: *"nhìn vào đâu để biết độ dài `If-None-Match` phụ thuộc kích thước response, và tại sao điều đó nguy hiểm dù attacker không đọc được body?"*

---

## 1. Xác nhận lỗ hổng — điều kiện nào khiến ETag rò kích thước

Thứ cần xác nhận ở CP1 không phải "victim bị hack", mà là **victim phát một validator mà độ dài của nó phụ thuộc kích thước response**. Đây là bậc thang đầu của chuỗi tấn công (CP2 khuếch đại thành 431).

Ba tính chất phải đồng thời đúng, mỗi cái neo vào một chỗ cụ thể trong `victim/index.js`:

| Điều kiện | Ở đâu | Vì sao cần |
| --- | --- | --- |
| ETag mặc định (không tắt) | Express bật sẵn; `victim/index.js` **không** gọi `app.set("etag", false)` | ETag `W/"<size_hex>-…"` mã hoá byte-length ở hệ 16 → độ dài đổi khi body qua ranh giới hex |
| Không set `Cache-Control` | `victim/index.js` không set header này | Browser heuristic-cache và **revalidate** → gửi lại `If-None-Match` ở lần điều hướng sau |
| Cookie không set `sameSite` | `express-session` trong `victim/index.js` để mặc định | Mặc định Lax → CP2 mang được cookie qua site khác (chưa cần ở CP1) |

Điểm mấu chốt để hiểu **vì sao**: `size_hex` = độ dài body ở hệ 16. Khi body vượt `0xfff → 0x1000`, phần hex dài thêm **1 ký tự** (`fff` 3 chữ số → `1000` 4 chữ số) → **toàn bộ ETag dài thêm 1 byte**. Browser lưu ETag đó và gửi lại nguyên văn trong `If-None-Match`. Vậy **độ dài header request** trở thành hàm của kích thước response — thứ mà cùng-origin còn không cần, nhưng CP2 sẽ đo được từ site khác.

Chuẩn bị để quan sát:

```bash
cd lab/lab06-etag-length-leak
docker compose up -d dns web browser     # cần victim + GUI browser
docker compose ps                          # chờ web = healthy
```

> **Trinh sát trong GUI browser.** Mở `https://127.0.0.1:3001` (chấp nhận cert) → đây là
> Chromium **thật chạy trong container**, phân giải `.test` qua CoreDNS. Trong đó mở
> `http://web.victim.test:3000/` và bật **DevTools → Network**. Các lệnh `docker compose …`
> ở trên là lệnh **host**, chạy ngoài GUI.

---

## 2. Payload — tạo tín hiệu và vì sao ETag đổi độ dài

Ở CP1 "payload" không phải exploit; nó là **cách bạn ép response đi qua ranh giới hex** để thấy ETag đổi. Mỗi bước có lý do:

1. Trên victim, dùng form **Create** thêm vài note. Mỗi note thêm **một `<li>`** vào body → tăng kích thước response một lượng biết trước. Đây là "núm vặn" kích thước.
2. Dùng form **Search** với một query. Response chỉ chứa các note `note.includes(query)` → số `<li>` (và kích thước body) phụ thuộc query khớp bao nhiêu note.
3. Trong DevTools → Network, xem header response của request search:

```http
GET /?query=<gì đó> HTTP/1.1
Host: web.victim.test:3000
```

```http
HTTP/1.1 200 OK
ETag: W/"<size_hex>-<hash>"
```

4. **Tải lại** cùng URL. Request thứ hai gửi kèm validator đã cache:

```http
If-None-Match: W/"<size_hex>-<hash>"
```

thường nhận `304 Not Modified`. Đây là điểm rò: **độ dài `If-None-Match` = độ dài ETag = hàm của kích thước body**.

Vì sao nó có tác dụng: victim không tắt ETag và không set `Cache-Control`, nên browser tự lưu validator và tự revalidate. Bạn không khai thác lỗi bộ nhớ hay chuỗi lạ — chỉ **dùng đúng cơ chế cache mà victim đã tình nguyện bật**.

Output mong đợi (thêm/bớt note để body vắt qua 4096 byte):

```text
body < 4096  ->  ETag: W/"fff-…"    (size_hex 3 chữ số)
body >= 4096 ->  ETag: W/"1000-…"   (size_hex 4 chữ số, DÀI HƠN 1 byte)
```

> CP1 chỉ **quan sát trực tiếp** metadata (được phép). Việc suy ra tín hiệu này **từ site khác mà không đọc header** là của CP2.

---

## 3. Kết quả — nhìn vào DevTools và nó chứng minh điều gì

Đọc ngay trong DevTools → Network (không cần tool ngoài). Chọn request search, xem tab Headers.

| Kiểm tra | PASS cần thấy | Chứng minh điều gì |
| --- | --- | --- |
| Có header `ETag` | `W/"<hex>-…"` | victim phát weak validator theo kích thước |
| Không có `Cache-Control` | vắng mặt | browser sẽ heuristic-cache + revalidate |
| Độ dài `size_hex` qua ranh giới | 3 chữ số (`fff`) ↔ 4 chữ số (`1000`) | body vượt `0x1000` làm ETag **dài thêm 1 byte** |
| Lần tải lại có `If-None-Match` | echo đúng ETag, trả `304` | validator (và độ dài của nó) đi ngược về server |

**Đối chứng để thấy điểm khác biệt.** Nếu victim set `Cache-Control: no-store` (hoặc tắt ETag), lần tải lại **sẽ không** gửi `If-None-Match` → không có validator nào để đo độ dài. Đó chính là hướng vá (nằm ở plan bản vá riêng, không thuộc lab này). Ý nghĩa an ninh: một validator vô hại cho cache lại **mã hoá kích thước** response — và kích thước response thường phụ thuộc **trạng thái riêng tư** (ví dụ: một note bí mật có khớp query hay không).

**Vì sao đây mới là "trinh sát" chứ chưa phải tấn công:** ở CP1 bạn đọc trực tiếp header — chỉ chứng minh *tín hiệu tồn tại*. CP2 sẽ đo cùng tín hiệu đó **từ `attacker.test`**, không đọc được bất kỳ header nào của victim.

---

## Bài nộp và kết luận

Nộp ảnh DevTools (hai request search: một dưới, một trên ranh giới) cho thấy `ETag`/`If-None-Match` đổi độ dài `size_hex`, kèm một câu kết **giải thích tại sao**: weak ETag mặc định của Express mã hoá byte-length ở hệ 16, nên khi body vượt `0xfff→0x1000` thì ETag (và `If-None-Match` echo) dài thêm đúng 1 byte — biến kích thước response (thường phụ thuộc trạng thái riêng tư) thành một tín hiệu quan sát được, chứ không phải một validator vô hại.
