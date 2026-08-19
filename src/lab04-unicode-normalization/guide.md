## Ethical Use (Read First)

- Run this lab only on localhost or in a private Docker network.
- Do not expose any service from this lab to the public Internet.
- Do not test these techniques on external systems without explicit written authorization.
- Treat all flags/secrets as training data and focus on remediation after reproduction.


# Lab04 - HCMUS Course Portal: Unicode Normalization

## 1. Mục tiêu lab

Sau khi hoàn thành lab, sinh viên có thể:

- Giải thích code point, grapheme, UTF-8, NFC, NFD, NFKC, NFKD, canonicalization, homoglyph, confusable, mixed script, và URL decoding order.
- Quan sát cùng một input qua các biểu diễn raw, decoded, normalized, proxy decision, app decision, và storage key.
- Tái hiện an toàn lỗi validate-before-canonicalize trên localhost.
- Phân tích bypass uniqueness, login lookup mismatch, và proxy/app route policy mismatch.
- Đặt lỗi trong bối cảnh một student portal có register/login/profile, course docs, và admin-only scholarship review.
- Sửa pipeline theo hướng decode once, normalize before security logic, validate allowlist, store canonical keys, và escape diagnostics.
- Viết regression test cho cả insecure mode và secure mode.

CP Problem Statement:

- CP1: Tạo hai student account có username hiển thị giống nhau trong portal, sau đó dùng Burp evidence để giải thích vì sao identity của profile trở nên mơ hồ.
- CP2: Điều tra liệu một student docs route có thể đi tới scholarship-review destination được bảo vệ thông qua khác biệt biểu diễn Unicode trong path hay không.
- CP3: Chuyển sang secure mode, kiểm chứng các phát hiện trước đó không còn tái hiện, và viết remediation note.

## 2. Kiến thức nền

- NFC/NFD xử lý tương đương chính tắc, ví dụ một ký tự có dấu có thể là một code point hoặc một base letter cộng combining mark.
- NFKC/NFKD xử lý thêm tương đương tương thích, ví dụ fullwidth Latin letters có thể fold về dạng ASCII-like.
- Confusable/homoglyph là vấn đề nhìn giống nhau, không nhất thiết được xử lý hết bằng normalization.
- URL decoding phải rõ ràng: decode một lần, reject malformed input, và không để proxy với app kiểm tra các biểu diễn khác nhau.
- Password không nên mặc định dùng cùng quy tắc normalize như username. Mỗi field cần chính sách riêng.

## 3. Scenario và kiến trúc lab

- Scenario: `HCMUS Course Portal`, một student learning portal local.
- Student areas: register, login, session-backed profile lookup, và course docs qua `/docs/:slug`.
- Protected area: `/admin/scholarship-review`, admin-only endpoint chứa local training flag.
- Attack destination: trong insecure mode, một docs slug Unicode có thể normalize thành `/admin/scholarship-review`.
- `proxy`: nginx lắng nghe `127.0.0.1:5004`, kiểm tra raw URI đơn giản, rồi chuyển request đến app.
- `victim`: Express app chạy bên trong Docker, có `LAB_MODE=insecure` hoặc `LAB_MODE=secure`.
- `docs/unicode-samples.md`: catalog mẫu dùng để quan sát và phòng thủ.
- `tests/normalization.test.js`: unit tests đặt tên theo validation matrix IDs từ `job002`.
- `tests/test_checkpoints.sh`: checkpoint script cho insecure mode.
- `tests/test_secure.sh`: regression script cho secure mode.

## 3.1. Giao diện portal và helper APIs

Giao diện chính là một portal thật hơn: sinh viên đăng nhập trước, sau đó vào dashboard để xem profile, course materials, và trạng thái scholarship review. Các helper API không xuất hiện như nút chức năng chính trong UI để tránh biến portal thành danh sách endpoint.

Helper API vẫn có thể dùng khi học viên cần quan sát biểu diễn dữ liệu:

- `/api/inspect?value=...` cho raw bytes, code points, và normalization forms.
- `/api/proxy-view` cho thông tin request nhìn từ proxy/app.
- `/api/accounts` cho quan sát danh sách account trong lab local.

Khi cần phân tích chuỗi hoặc encoding ngoài UI, có thể dùng công cụ độc lập như CyberChef: `https://gchq.github.io/CyberChef/`.

## 4. Threat model

Kẻ tấn công trong lab chỉ gửi request đến dịch vụ local. Mục tiêu là quan sát lỗi xử lý dữ liệu khi:

- App validate raw username nhưng session-backed student profile ACL và canonical lookup dùng hai biểu diễn khác nhau.
- Proxy kiểm tra raw student docs path nhưng app decode/normalize path segment sau đó.
- Admin-only scholarship review flag bị dùng làm local attack destination trong insecure mode.
- Diagnostics hiển thị raw input mà không escape hoặc không label rõ biểu diễn.

Không dùng lab này để kiểm thử hệ thống bên ngoài.

## 5. Checkpoint thực hành

Completion model:

- Lab04 có 3 checkpoint chính.
- CP2 là checkpoint kiểu CTF flag vì mục tiêu là chứng minh đã đến đúng protected training destination.
- CP1 là evidence-based: sinh viên hoàn thành bằng response JSON, trường quan sát cụ thể, Burp evidence, và giải thích ngắn.
- CP3 kết hợp evidence-based secure verification với writing-based remediation write-up.
- Tiêu chí hoàn thành chi tiết nằm trong `docs/CP1.md`, `docs/CP2.md`, và `docs/CP3.md`.

Burp Suite workflow:

- Cấu hình browser đi qua Burp Proxy.
- Dùng portal UI để tạo session và request thật.
- Dùng Proxy HTTP history để chọn request quan trọng.
- Send to Repeater để lặp lại request, đổi path/body, và so sánh response.
- Dùng scripts trong `tests/` để tự kiểm tra kỹ thuật sau khi đã quan sát bằng Burp.

### CP1: Quan sát lookalike username bypass profile ACL

Detailed completion criteria: `docs/CP1.md`.

Trong browser qua Burp, đăng ký và đăng nhập username dạng composed `café`, sau đó đăng ký username nhìn giống nhưng dùng combining mark `café`. Từ Burp Proxy HTTP history, gửi request `/api/profile/caf%C3%A9` sang Repeater và resend với session cookie.

Quan sát:

- Session thuộc về username raw `café`.
- Insecure profile ACL kiểm tra raw requested username trước.
- Profile lookup sau đó dùng canonical key và có thể trả account raw `café`.

Practice:

- Vì sao hai username nhìn giống nhau nhưng có code point khác nhau?
- Trường `acl.checked` nói gì về thứ tự kiểm tra?
- Vì sao secure mode phải dùng canonical key cho cả uniqueness, ACL, và lookup?

### CP2: Proxy/app policy mismatch vào scholarship review

Detailed completion criteria: `docs/CP2.md`.

Trong Burp Repeater, gửi request:

```http
GET /docs/%EF%BC%8Fadmin/scholarship-review HTTP/1.1
Host: 127.0.0.1:5004
```

Quan sát:

- Proxy chỉ thấy raw URI dưới `/docs/`.
- App decode và NFKC-normalize slug thành `/admin/scholarship-review`.
- Insecure mode trả training flag local `FLAG{unicode_scholarship_review_route_mismatch}`.

Practice:

- Vì sao fullwidth slash không nên trở thành route separator sau policy check?
- Proxy và app cần chia sẻ giả định nào trong secure mode?
- Vì sao flag phải là local training data, không phải external target?

### CP3: Bật secure mode, kiểm chứng remediation, và viết bản vá

Detailed completion criteria: `docs/CP3.md`.

Khởi động secure mode, dùng Burp để lặp lại CP1 và CP2, sau đó viết remediation note dựa trên evidence đã thu thập.

Quan sát:

- Duplicate canonical username bị block.
- Session-backed profile lookup trả đúng canonical account.
- Fullwidth slash route escape bị reject.
- Route `/docs/caf%C3%A9` vẫn được chấp nhận như một docs slug hợp lệ.

Required content:

- Identity: normalize before uniqueness, session authorization, and profile lookup.
- Routes: decode once, normalize, validate route boundaries, then dispatch.
- Diagnostics: escape raw input before display.
- Policy: avoid blanket rejection of legitimate Unicode identifiers.
- Tests: đề xuất ít nhất một regression test có tên và expected result.

Practice:

- Vì sao secure mode vẫn cho phép một số non-ASCII Latin identifier hợp lệ?
- Vì sao password field không dùng cùng rule normalize như username?
- Tại sao route slug hợp lệ khác với fullwidth slash escape?
- Bạn sẽ chuẩn hóa field nào bằng NFC và field nào bằng NFKC?
- Bạn sẽ log raw input, canonical input, hay cả hai?
- Regression test nào đảm bảo không overblock Unicode hợp lệ?

## 6. Phòng thủ

- Decode URL/path input bằng parser rõ ràng.
- Reject malformed percent encoding và invalid UTF-8.
- Không double-decode security-sensitive values.
- Normalize trước khi check uniqueness, authorization, route policy, hoặc storage lookup.
- Document normalization form theo từng field.
- Validate allowlist sau canonicalization.
- Dùng một canonical storage key cho account identity.
- Tách display name khỏi account ID.
- Reject hoặc cảnh báo mixed-script/confusable-sensitive identifiers theo policy.
- Test cả case được phép và case bị chặn để tránh blanket rejection.
- Escape raw input trước khi hiển thị diagnostics.

## 7. Câu hỏi thảo luận

- Khi nào nên dùng NFC thay vì NFKC?
- Vì sao normalization không đủ để xử lý confusables?
- Làm sao thiết kế diagnostics để giúp học viên mà không tạo payload catalog?
- Nếu một source chỉ là conference demo, cần thêm bằng chứng gì trước khi đưa vào public guide?
- Trong production, bạn sẽ log raw input, canonical input, hay cả hai? Cần bảo vệ log như thế nào?
