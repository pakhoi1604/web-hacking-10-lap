# Glossary — Lab 02 ORM Leak

- **ORM Leak**: rò rỉ dữ liệu qua API filter/search dựa trên ORM khi developer **không whitelist field** — attacker lọc theo trường nhạy cảm hoặc traverse quan hệ.
- **Over-permissive filtering**: endpoint nhận `filter_field` tuỳ ý (`author__password_hash`, `author__secrets__reset_token`) rồi truyền thẳng vào `QuerySet.filter(**kwargs)`.
- **Boolean oracle (blind extraction)**: suy ra bí mật từng ký tự bằng cách so sánh phản hồi có/không có bản ghi. `__startswith=<prefix>` trả non-empty ⇒ prefix đúng → nối ký tự tiếp.
- **Timing oracle**: biến thể side-channel — victim gọi `pg_sleep(0.5)` khi filter khớp; đo độ trễ để suy ra hit/miss ngay cả khi response bị che.
- **FK traversal (1-hop / 2-hop)**: `author__password_hash` (Story→User), `author__secrets__reset_token` (Story→User→UserSecret, `related_name="secrets"`).
- **Field allowlist (whitelist)**: phòng thủ — chỉ cho phép filter theo danh sách `ALLOWED_FILTER_FIELDS`; field ngoài danh sách → **403**.
- **Rate limiting**: giới hạn request/IP để làm chậm blind extraction (defense: 30 req/60s → 429).
- **M2 → M3**: M2 = có bản insecure/secure đối chứng; M3 = hồi quy tự động một lệnh + môi trường pin chứng minh "insecure rò rỉ → secure chặn".
- **Regression gate**: `./script.sh regress` — dựng cả hai target, so verdict rò rỉ với kỳ vọng, ghi `evidence/regression/summary.json`.
