# Glossary — Lab 01 Successful Errors

- **SSTI (Server-Side Template Injection)**: input người dùng bị đưa vào template và được engine thực thi (ở đây: Jinja2 qua `render_template_string`).
- **Blind SSTI**: kết quả render không trả về cho attacker (trang luôn báo "thành công"), buộc phải dùng kênh phụ (lỗi/thời gian) để trích dữ liệu.
- **Successful Errors**: kỹ thuật biến thông báo lỗi thành kênh exfil — ép engine "lỗi đúng cách" để nhét dữ liệu attacker vào chuỗi lỗi.
- **ValueError oracle**: `[].index(<data>)` không tìm thấy `<data>` trong list rỗng → `ValueError: <data> is not in list`, đẩy `<data>` vào message. `<data>` = nội dung file/env cần đọc.
- **Fingerprint polyglot**: `{{ 7/'0' }}` → `TypeError: unsupported operand type(s) for /: 'int' and 'str'` xác nhận backend Python/Jinja2 (khác Twig/PHP).
- **Filter bypass**: né blacklist trên `/safe-render` bằng hex-encode tên thuộc tính (`\x6fs` = `os`) và tách token nhạy cảm sang tham số `key` khác.
- **str(e) leak**: lỗ hổng gốc — nhét `str(exception)` vào HTTP response, phơi bày nội bộ.
- **M2 → M3**: M2 = có bản insecure/secure đối chứng; M3 = hồi quy tự động một lệnh + môi trường pin chứng minh "trước lỗi → sau vá".
- **Regression gate**: `./script.sh regress` — dựng cả hai target, so verdict rò rỉ với kỳ vọng, ghi `evidence/regression/summary.json`.
