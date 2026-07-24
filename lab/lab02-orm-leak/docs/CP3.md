# Checkpoint 3 — Vá & chứng minh vá (defense)

Xem `../defense/userapi/views.py` + `../guide.md` (Remediations). CP này liệt kê checklist + verdict kỳ vọng.

## Biện pháp phòng thủ
- [ ] `ALLOWED_FILTER_FIELDS` whitelist — field ngoài danh sách → **403** (không phải 400, để phân biệt rõ).
- [ ] Cột nhạy cảm (`password_hash`, `reset_token`) KHÔNG nằm trong whitelist.
- [ ] `pg_sleep` bị gỡ bỏ hoàn toàn → timing oracle vô hiệu.
- [ ] Rate limiting theo IP (30 req/60s → 429) làm chậm brute-force.

## Chứng minh vá
```bash
./script.sh up-secure && ./script.sh run-secure
```
- [ ] `evidence/secure/summary.json` → `flag1Leaked:false`, `flag2Leaked:false`, `fieldBlocked:true`, `leaked:false`.

## Câu hỏi thảo luận
- Vì sao whitelist thắng blacklist? Nếu chỉ chặn `password_hash` thì còn hở gì?
- Tách "field được filter" khỏi "field được trả về" quan trọng thế nào?
