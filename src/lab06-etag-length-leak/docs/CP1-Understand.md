# CP1 — Hiểu: vì sao một ETag "vô hại" lại rò kích thước response

> Lab: `lab06-etag-length-leak` · Site mục tiêu: Notes (`http://victim.test/` qua GUI `http://127.0.0.1:3001`)
> Bloom: Hiểu (Understand) · Thời lượng: 30–45 phút · Công cụ: DevTools trong GUI Chromium
> Cần trước: — (bắt đầu từ đây) · Tiếp theo: `CP2-Apply.md`
> An toàn: Lab chỉ chạy cục bộ trong Docker (network `internal: true`, không có Internet). Flag là giả. Mọi kỹ thuật ở đây chỉ dùng trong phạm vi lab này.

---

## Mục tiêu

CP1 là bước hiểu primitive — chưa khai thác, chưa lấy flag. Thứ cần xác nhận **không** phải "victim bị hack", mà là: **victim phát một validator mà độ dài của nó phụ thuộc kích thước response**. Đây là bậc thang đầu của chuỗi tấn công (CP2 khuếch đại nó thành `431`).

Hết CP1, bạn phải tự trả lời được, bằng lời của mình:

1. Nhìn vào đâu để biết độ dài `If-None-Match` phụ thuộc kích thước response?
2. Tại sao điều đó nguy hiểm dù attacker **không đọc được** body của victim?

Tiêu chí đạt: giải thích đúng vì sao **weak ETag mặc định** của Express mã hoá byte-length ở hệ 16, nên chênh **1 byte** ở ranh giới hex đủ làm kênh phụ. Hiểu cơ chế quan trọng hơn thuộc payload.

Cả bài giữ một nhịp: **dự đoán → thử → giải thích**. Mỗi bước, hãy tự đoán server trả gì trước khi đọc đáp án.

---

## Chuẩn bị

```bash
cd lab/lab06-etag-length-leak
docker compose up -d dns web browser     # cần victim + GUI browser
docker compose ps                          # chờ web = healthy
```

> **Trinh sát trong GUI browser.** Mở `http://127.0.0.1:3001` → đây là Chromium **thật chạy trong container**, phân giải `.test` qua CoreDNS. Trong đó mở `http://victim.test/` và bật **DevTools → Network**. Các lệnh `docker compose …` ở trên là lệnh **host**, chạy ngoài GUI.

Trên `victim.test` bạn thấy một app "Notes" đơn giản: mỗi session có danh sách note riêng, form **Create** thêm note, form **Search** lọc note theo chuỗi con. Trông vô hại — đó chính là cái bẫy.

---

## Câu hỏi 1 — Ba điều kiện nào khiến ETag rò kích thước?

Trước khi đụng payload, hãy soi ba tính chất phải **đồng thời** đúng, mỗi cái neo vào một chỗ cụ thể trong `victim/index.js`:

| Điều kiện | Ở đâu | Vì sao cần |
| --- | --- | --- |
| ETag mặc định (không tắt) | Express bật sẵn; `victim/index.js` **không** gọi `app.set("etag", false)` | ETag `W/"<size_hex>-…"` mã hoá byte-length ở hệ 16 → độ dài đổi khi body qua ranh giới hex |
| Không set `Cache-Control` | `victim/index.js` không set header này | Browser heuristic-cache và **revalidate** → gửi lại `If-None-Match` ở lần điều hướng sau |
| Cookie không set `sameSite` | `express-session` để mặc định (Lax) | CP2 mang được cookie qua site khác (chưa cần ở CP1) |

> Dự đoán trước khi thử. `size_hex` = độ dài body ở hệ 16. Khi body vượt `0xfff → 0x1000`, phần hex dài thêm **1 ký tự** (`fff` 3 chữ số → `1000` 4 chữ số). Vậy toàn bộ ETag sẽ dài thêm mấy byte?

Đáp án: **1 byte**. Browser lưu ETag đó rồi gửi lại nguyên văn trong `If-None-Match` ở lần điều hướng sau. Vậy **độ dài header request** trở thành hàm của kích thước response — thứ mà cùng-origin còn không cần, nhưng CP2 sẽ đo được từ site khác.

Chốt Câu hỏi 1: victim phát một validator theo kích thước và không hề chặn browser cache lại nó.

---

## Câu hỏi 2 — Làm sao tự ép ETag đổi độ dài để tận mắt thấy?

Ở CP1 "payload" không phải exploit; nó là **cách bạn ép response đi qua ranh giới hex** để thấy ETag đổi. Mỗi bước có lý do:

1. Trên victim, dùng form **Create** thêm vài note. Mỗi note thêm **một `<li>`** vào body → tăng kích thước response một lượng biết trước. Đây là "núm vặn" kích thước.
2. Dùng form **Search** với một query. Response chỉ chứa các note `note.includes(query)` → số `<li>` (và kích thước body) phụ thuộc query khớp bao nhiêu note.
3. Trong DevTools → Network, xem header response của request search:

```http
GET /?query=<gì đó> HTTP/1.1
Host: victim.test
```

```http
HTTP/1.1 200 OK
ETag: W/"<size_hex>-<hash>"
```

4. **Tải lại** cùng URL. Request thứ hai gửi kèm validator đã cache:

```http
If-None-Match: W/"<size_hex>-<hash>"
```

> Dự đoán trước khi thử. Response lần 2 sẽ là `200` hay `304`? Và độ dài `If-None-Match` liên quan gì tới kích thước body lần 1?

Thực tế thường nhận `304 Not Modified`. Đây là điểm rò: **độ dài `If-None-Match` = độ dài ETag = hàm của kích thước body**. Bạn không khai thác lỗi bộ nhớ hay chuỗi lạ — chỉ **dùng đúng cơ chế cache mà victim đã tình nguyện bật**.

Output mong đợi (thêm/bớt note để body vắt qua 4096 byte):

```text
body < 4096  ->  ETag: W/"fff-…"    (size_hex 3 chữ số)
body >= 4096 ->  ETag: W/"1000-…"   (size_hex 4 chữ số, DÀI HƠN 1 byte)
```

> CP1 chỉ **quan sát trực tiếp** metadata (được phép). Việc suy ra tín hiệu này **từ site khác mà không đọc header** là của CP2.

Chốt Câu hỏi 2: bạn tự tay thấy ETag (và `If-None-Match` echo) dài thêm đúng 1 byte khi body vượt `0x1000` — tín hiệu tồn tại thật, không phải nghe kể.

---

## Kết quả — nhìn vào DevTools và nó chứng minh điều gì

Đọc ngay trong DevTools → Network (không cần tool ngoài). Chọn request search, xem tab Headers.

| Kiểm tra | PASS cần thấy | Chứng minh điều gì |
| --- | --- | --- |
| Có header `ETag` | `W/"<hex>-…"` | victim phát weak validator theo kích thước |
| Không có `Cache-Control` | vắng mặt | browser sẽ heuristic-cache + revalidate |
| Độ dài `size_hex` qua ranh giới | 3 chữ số (`fff`) ↔ 4 chữ số (`1000`) | body vượt `0x1000` làm ETag **dài thêm 1 byte** |
| Lần tải lại có `If-None-Match` | echo đúng ETag, trả `304` | validator (và độ dài của nó) đi ngược về server |

**Đối chứng để thấy điểm khác biệt.** Nếu victim set `Cache-Control: no-store` (hoặc tắt ETag), lần tải lại **sẽ không** gửi `If-None-Match` → không có validator nào để đo độ dài. Đó chính là hướng vá (CP4). Ý nghĩa an ninh: một validator vô hại cho cache lại **mã hoá kích thước** response — và kích thước response thường phụ thuộc **trạng thái riêng tư** (ví dụ: một note bí mật có khớp query hay không).

**Vì sao đây mới là "trinh sát" chứ chưa phải tấn công:** ở CP1 bạn đọc trực tiếp header — chỉ chứng minh *tín hiệu tồn tại*. CP2 sẽ đo cùng tín hiệu đó **từ `attacker.test`**, không đọc được bất kỳ header nào của victim.

---

## Chốt CP1 → mở CP2

Ta đã hiểu điều kiện tiên quyết khiến bài này khai thác được: victim phát một **validator có độ dài phụ thuộc kích thước response**, và browser tự cache + gửi lại nó. Nhưng ta vẫn chưa biết cách đọc tín hiệu này **từ một site khác** khi không đọc được response của victim. Đó là việc của CP2: biến chênh 1 byte thành một **oracle nhị phân** đo từ `attacker.test`, rồi rò từng ký tự flag của bot.

Tiếp theo: `CP2-Apply.md`.

---

## Bài nộp và kết luận

Nộp ảnh DevTools (hai request search: một dưới, một trên ranh giới) cho thấy `ETag`/`If-None-Match` đổi độ dài `size_hex`, kèm một câu kết **giải thích tại sao**: weak ETag mặc định của Express mã hoá byte-length ở hệ 16, nên khi body vượt `0xfff→0x1000` thì ETag (và `If-None-Match` echo) dài thêm đúng 1 byte — biến kích thước response (thường phụ thuộc trạng thái riêng tư) thành một tín hiệu quan sát được, chứ không phải một validator vô hại.

---

## Câu hỏi thảo luận (CP1)

1. Vì sao chênh lệch chỉ **1 byte** ở `size_hex` lại đủ làm kênh phụ, trong khi một validator "bình thường" thì không? (Gợi ý: điều gì làm 1 byte đó *quan sát được từ xa* — nghĩ tới lần echo `If-None-Match`.)
2. Nếu ta là người phòng thủ và chỉ được nhìn log của victim, tín hiệu nào tố cáo một cuộc đo ETag-length đang diễn ra? (Gợi ý: URL rất dài, revalidate lặp lại, `431` bất thường.)
3. `Cache-Control: no-cache` có đóng được lỗ này không, hay phải `no-store`? Khác nhau ở chỗ nào về việc browser còn gửi `If-None-Match` hay không? (Gợi ý: xem lại CP4.)
