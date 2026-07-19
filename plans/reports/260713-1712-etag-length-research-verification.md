# Xác minh research: Cross-Site ETag Length Leak

## Tóm tắt

Đã đối chiếu hai research với bài gốc của Takeshi Kaneko, PortSwigger, RFC 9110/9111, Node.js và MDN ngày 2026-07-13. Cơ chế public là có thật: ETag length có thể đi qua `If-None-Match`, chạm header limit và tạo một browser-side oracle. Chương luận văn mới dùng fact này, nhưng phân biệt rõ public technique, behavior phụ thuộc Chromium và implementation Lab06.

## Kết quả đối chiếu

| Phát biểu | Trạng thái | Điều chỉnh áp dụng |
|---|---|---|
| Kaneko công bố ETag-length XS-Leak; PortSwigger ghi nhận trong Top 10 2025. | Xác nhận. | Cite bài gốc và PortSwigger. |
| Cache revalidation có thể gửi ETag qua `If-None-Match`. | Xác nhận. | Cite RFC 9110/9111. |
| Node default request header limit là 16 KiB. | Xác nhận. | Cite Node; không suy ra mọi proxy có cùng limit/status. |
| `private` đủ để chặn browser cache. | Sai. | RFC 9111 cho phép private cache; secure mode phải `no-store`. |
| `history.length` là oracle chuẩn, phổ quát. | Sai/không đủ bằng chứng. | Viết là Chromium-specific candidate; pin browser và lưu raw measurements. |
| Lab là blueprint chưa implement, dùng `victim.test`/`attacker.test`. | Sai với repository hiện tại. | Lab06 đã có source, dùng `localhost:5006` và `localhost:5106`: cross-origin nhưng không khác-site. |
| Framework Express mặc định là bằng chứng đủ cho ETag length. | Không áp dụng trực tiếp. | Lab tắt Express ETag default và tạo ETag educational riêng. |

## Phạm vi đã kiểm tra

- `context/c6-deep-research.md`
- `context/c6-deep-research-2.md`
- `lab/lab06-etag-length-leak/guide.md`, CP2, CP3, victim source, attacker source và tests
- Nguồn ngoài: Kaneko, PortSwigger, RFC 9110/9111/6585, Node.js, MDN, Chrome Developers

## Thay đổi kết quả

- Thêm `docs/thesis/content/chuong-etag-length-leak.tex`.
- Nối chương sau SOAPwn trong `docs/thesis/main.tex`.
- Thêm bibliography entries có URL/urldate vào `docs/thesis/references/REF.bib`.

## Câu hỏi chưa giải quyết

- Browser build/OS nào hiện cho CP2 history cluster ổn định? Cần chạy browser runner và lưu raw evidence trước khi khẳng định kết quả thực nghiệm trong luận văn.
- Nếu cần đánh giá SameSite cross-site thực sự, cần một biến thể HTTPS với hostname khác registrable domain; không suy luận từ topology localhost hiện tại.
