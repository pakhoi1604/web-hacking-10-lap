# CP3 — Phân tích: vì sao oracle chạy được, và nó gãy ở đâu

> Lab: `lab06-etag-length-leak` · Đối tượng phân tích: exploit CP2 (`attacker/public/index.html`) + `victim/index.js`
> Bloom: Phân tích (Analyze) · Thời lượng: 45–60 phút · Công cụ: DevTools panel/DEBUG rows + đọc code, không viết code mới
> Cần trước: `CP2-Apply.md` (đã dựng oracle chạy được + rò một flag) · Tiếp theo: `CP4-Evaluate.md`
> An toàn: Lab chỉ chạy cục bộ trong Docker. Flag là giả. Ở CP3 ta **mổ xẻ** exploit đã có, không thêm khả năng tấn công mới.

---

## Mục tiêu

CP2 đã cho oracle **chạy**. CP3 hỏi **vì sao nó chạy được** — và quan trọng hơn: **bỏ đi điều kiện nào thì nó gãy**. Đây là bước phân tích: tách chuỗi thành các mắt xích, chỉ ra mỗi mắt xích neo vào đâu, rồi làm thí nghiệm đối chứng để thấy mắt xích nào là bắt buộc.

Hết CP3, bạn phải tự trả lời được:

1. Attacker suy ra 431-hay-không bằng cách nào khi **không đọc được** response của victim?
2. Vì sao chuỗi này **chỉ** chạy khi cross-site thật, và gãy ở đâu nếu bỏ từng điều kiện?
3. Vì sao cần binary-search ngưỡng, majority-vote ≥2/3, và re-calibrate riêng cho GUI?
4. Người phòng thủ đứng ở victim **nhìn thấy gì** khi cuộc rò đang diễn ra?

Không viết code ở CP3. Bạn đọc panel/DEBUG rows và code đã có, rồi giải thích.

---

## Câu hỏi 1 — Oracle: đọc 431/200 mà không đọc response

Attacker không đọc được body, header, status, `ETag`, `Content-Length` của victim. Vậy nó phân biệt 431 với 200 bằng gì?

> Dự đoán trước khi thử. Cửa sổ đo điều hướng tới cùng URL **2 lần** rồi về `about:blank`. Nếu một lần điều hướng **thất bại** (431), số entry trong history sẽ khác gì so với khi cả hai thành công?

Cơ chế `got431` đọc `win.history.length`:

- Cả hai nav thành công (miss, 200): mỗi nav + `about:blank` → history **+3** → `diff === 3`.
- Nav thứ 2 thất bại (hit, 431): điều hướng hỏng **không** tạo history entry mới → history **+2** → `diff === 2`.

`history.length` là thuộc tính **đọc được cross-origin** (không vi phạm Same-Origin Policy). Vậy attacker chỉ quan sát side-effect trên cửa sổ **mình** mở, suy ra 431/200, mà không hề chạm vào dữ liệu của victim. Đây chính là định nghĩa XS-Leak.

Vì sao ký tự **đúng** cho ra 431: ký tự đoán đúng → note flag khớp query → thêm 1 `<li>` → body vượt `0x1000` → `If-None-Match` dài thêm 1 byte → tại ngưỡng `pad` đã hiệu chỉnh, request vượt giới hạn header Node (~16 KiB) → **431**. Ký tự **sai** → body nhỏ hơn → không vượt → **200/304**.

---

## Câu hỏi 2 — Bốn điều kiện, bỏ cái nào thì gãy ở đâu?

Chuỗi khớp được là vì **bốn** điều kiện đồng thời đúng, mỗi cái neo vào một chỗ:

| Điều kiện | Ở đâu | Vai trò trong chuỗi |
| --- | --- | --- |
| ETag phụ thuộc kích thước | `victim/index.js` (ETag mặc định) | Primitive CP1: body qua `0x1000` → `If-None-Match` dài thêm 1 byte |
| Cross-site thật | `infra/dns/Corefile`: `attacker.test` ≠ `victim.test` | SameSite mới có nghĩa; nếu cùng site, oracle này vô nghĩa |
| Cookie Lax + ngoại lệ Lax-POST-2min | `victim/index.js` (không set `sameSite`) | Điều hướng GET top-level mang cookie bot; CSRF `POST /new` mang cookie nếu cookie mới < 2 phút |
| Giới hạn header ~16 KiB | Node HTTP mặc định (victim) | Nhồi `pad` + `If-None-Match` dài thêm 1 byte → vượt giới hạn → **431** |

**Đối chứng — bỏ từng điều kiện (làm thí nghiệm, đừng chỉ đọc):**

- **Cùng site** (bản lab cũ `localhost:5006` vs `:5106`): SameSite không phân biệt → mọi cookie tự do → mất luôn bài toán "làm sao mang session bot"; đồng thời không tái hiện được ràng buộc thực tế. → cross-site mới đúng mô hình đe dọa.
- **Không CSRF được** (ví dụ `sameSite: 'strict'` hoặc token chống CSRF): `prepare` không tạo được note đệm trong session bot → không nhồi response tới ranh giới → oracle vô hiệu.
- **Không có validator phụ thuộc kích thước** (`no-store` / tắt ETag): lần nav 2 không gửi `If-None-Match` → không có chênh 1 byte → không 431. (Đây là hướng vá — CP4.)

> Bạn có thể *thấy* mắt xích thứ ba/thứ tư gãy ngay trong self-test: nếu để `prepare` chạy quá 2 phút, CSRF POST mất cookie → note vào nhầm session → panel rò sai. Đó là điều kiện "Lax-POST-2min" tự tố cáo mình khi vắng mặt.

---

## Câu hỏi 3 — Vì sao cần binary-search, majority-vote, và re-calibrate cho GUI?

Oracle không "sạch" tuyệt đối — nó là phép đo trên một hệ có nhiễu. Ba chi tiết trong code là để **chống nhiễu**, không phải trang trí:

- **Binary search ngưỡng `pad` với baseline `known+"X"`.** `"X"` không thể là ký tự flag (`[a-z_]`), nên baseline là mức "chắc chắn miss" — ngưỡng nền **không** có đóng góp của flag. Tìm đúng ngưỡng ở mép 431/200 để một byte thêm vào (khi đoán đúng) mới đủ đẩy qua giới hạn. Ngưỡng sai → hoặc luôn 431 (dương tính giả), hoặc luôn 200 (âm tính giả).
- **Majority-vote ≥2/3.** Trong GUI, 431 giả (nhiễu) xuất hiện lẻ tẻ nhưng **hiếm khi lặp lại**. Nên một hit phải tái xác nhận: cần ≥2/3 lần cùng cho 431 mới nhận. 1/3 → coi là dương tính giả, bỏ. Đây là lý do vòng lặp B4 chạy lại `got431` thêm 2 lần.
- **Re-calibrate toàn dải cho GUI (`if (!navigator.webdriver)`).** Bot chạy headless (`navigator.webdriver === true`) → môi trường sạch, giữ nudge gốc cho nhanh. GUI (người thật) nhiễu hơn → mỗi vị trí re-calibrate toàn dải `[10000, 18000]` để tránh ngưỡng **trôi** làm các vị trí sâu bị miss. Cùng một exploit tự thích nghi hai môi trường qua một cờ.

> Dự đoán trước khi thử. Nếu bạn **tắt** majority-vote (nhận ngay hit đầu tiên) và chạy self-test trong GUI với note `qweqwe`, kết quả `known` sẽ ổn định hay lệch? (Gợi ý: chuỗi lặp + nhận-ngay = dễ ra `qwek`.)

---

## Câu hỏi 4 — Người phòng thủ nhìn thấy gì? (tàng hình)

Đứng ở victim, một bộ giám sát thấy gì trong lúc attacker rò từng ký tự?

- **Không** thấy body/header/status của mình bị đọc — vì chúng **không** bị đọc.
- Chỉ thấy một loạt request search bình thường (`GET /?query=…`) và vài `POST /new` — giống một user đang dùng app.
- Tín hiệu bất thường *duy nhất*, nếu có log kỹ: **URL rất dài** (do `pad`), **revalidate lặp lại** cùng URL, và **`431` bất thường** trên một tham số. Nhưng không có "cuộc rò từng ký tự" nào hiện ra rõ ràng.

Ý nghĩa an ninh: đây là XS-Leak — rò **trạng thái riêng tư** (một note bí mật có khớp query hay không) qua **hiệu ứng phụ của browser**, không phá Same-Origin Policy, và **gần như vô hình** với victim. Đó là lý do phải vá ở nguồn (CP4): không thể trông chờ "phát hiện" một cuộc tấn công không để lại dấu vết rõ ràng.

---

## Câu hỏi 5 — Biến thể B: vì sao CSRF POST (A) không phải là điều kiện cốt lõi?

Biến thể A nhồi kích thước response bằng **CSRF `POST /new`** (trồng note). Điều này gây hai hạn chế mà nhiều người *nhầm* là bản chất của lỗ hổng:

1. **Note hiện ra** → victim có thể thấy (lộ vết ghi).
2. **Chỉ khai thác được trong ~2 phút** — vì cross-site **POST** chỉ mang cookie trong cửa **Lax-allowing-unsafe 2 phút**.

**Biến thể B** (`attacker/public/getnav.html`, phục vụ tại `/getnav`) chứng minh cả hai chỉ là **đặc tính của cách nhồi kích thước A chọn**, không phải của kỹ thuật:

- Nhồi kích thước response bằng **param GET `rpad`** victim **reflect** (escaped) vào body — thay cho trồng note.
- Toàn bộ chạy qua **điều hướng top-level GET** (đã là cách đọc oracle của A). Cookie **SameSite=Lax vẫn tự gửi ở MỌI điều hướng top-level** (không phải POST) → **không có cửa 2 phút**.
- **Không `POST /new`** → **không note nào bị trồng** → tàng hình hơn A (đối chiếu Câu hỏi 4).

| | Biến thể A (CSRF POST) | Biến thể B (GET-nav) |
|---|---|---|
| Nguồn nhồi response | Trồng note qua `POST /new` | `rpad` reflect qua GET |
| Cookie cross-site | POST → **cửa Lax-unsafe 2 phút** | Top-level GET → **mọi lần, không giới hạn** |
| Dấu vết ở victim | **Note hiện ra** | **Không ghi gì (tàng hình)** |
| Oracle | `history.length` + 431 (giống nhau) | `history.length` + 431 (giống nhau) |

Bài học lõi về SameSite: **Lax chặn cookie trên cross-site POST (trừ cửa unsafe 2 phút), nhưng vẫn gửi cookie trên cross-site top-level GET/điều hướng.** Đó là lý do XS-Leak thực tế ưu tiên kênh GET/nav (đọc-thuần, tàng hình, không giới hạn thời gian).

**Bản vá vẫn chặn cả B** (không cần đổi CP4): L1 tắt ETag (mất bit rò), L2 `no-store` (không revalidate → không `If-None-Match` → không 431), L3 `SameSite=Strict` (cross-site top-level GET **không** mang cookie). Mỗi lớp một mình đủ giết B; L3 nhắm đúng kênh của B.

> Chạy thử B: mở `http://attacker.test/getnav?known=FLAG{` trong GUI (Start), hoặc nộp URL đó cho bot / đặt `EXPLOIT_PATH=/getnav`. So sánh: sau khi chạy, danh sách note ở victim **không đổi** (A thì đầy note đệm).

---

## Bài nộp (CP3)

Không rò flag mới ở CP3. Nộp một **bản phân tích ngắn** (không cần code), gồm:

1. **Bản đồ mắt xích → cơ chế:** với mỗi điều kiện trong bảng Câu hỏi 2, viết một dòng nó đóng góp gì cho việc tạo ra tín hiệu 431.
2. **Một đối chứng bạn đã chạy:** chọn một điều kiện (khuyến nghị: để `prepare` chạy quá 2 phút, hoặc chạy chồng trong cùng session), mô tả panel/DEBUG rows *trước và sau*, và giải thích vì sao oracle gãy.
3. Một câu kết: vì sao đây là XS-Leak (rò trạng thái riêng tư qua side-effect) chứ không phải "đọc trộm response".

Tiêu chí chấm: một bài chỉ mô tả lại cách chạy exploit (đó là CP2) mà không ánh xạ mắt xích → cơ chế và không có đối chứng thực nghiệm, thì chưa đạt. Phân tích quan trọng hơn thao tác.

---

## Câu hỏi thảo luận (CP3)

1. `history.length` bị giới hạn (cap ~50) nên code phải `win.close()` + mở lại khi vượt 45. Nếu browser **không** cho đọc `history.length` cross-origin, attacker còn oracle nào khác để phân biệt 431/200? (Gợi ý: XS-Leaks Cheat Sheet — timing, `onerror`, frame counting.)
2. Majority-vote đổi lấy gì để lấy độ tin cậy? (Gợi ý: số request tăng gấp mấy lần, và điều đó ảnh hưởng cửa sổ 2 phút thế nào.)
3. Nếu victim thêm **jitter** (chèn byte ngẫu nhiên vào body) mà **không** tắt ETag, oracle có chết hẳn không hay chỉ chậm/nhiễu hơn? Vì sao đó là "vá mép" chứ không phải vá gốc? (Gợi ý: xem "vá không đủ" ở CP4.)
