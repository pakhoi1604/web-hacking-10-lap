# Checkpoint 2 — Bypass, Vá & Chứng minh vá (vá → test)

Xem chi tiết trong `../guide.md` (Phase 3 + Remediations). CP này liệt kê checklist + verdict kỳ vọng.

## Bypass filter (trên victim)
- [ ] `/safe-render` chặn `_`, `os`, `globals`... nhưng hex-encode + `request.args.key` vẫn đọc được env `FLAG_TASK4`.
- [ ] `evidence/insecure/summary.json` → `bypassLeak:true` (non-blocking, minh hoạ blacklist thất bại).

## Vá (defense)
- [ ] `defense/app.py` dùng `render_template(...)` (data, không phải template) — không còn SSTI.
- [ ] Không dùng `str(e)` trong response; lỗi chỉ ghi log, trả `500 Internal Server Error` generic.

## Chứng minh vá
```bash
./script.sh up-secure && ./script.sh run-secure
```
- [ ] `evidence/secure/summary.json` → tất cả verdict `false`, `errorLeaked:false`.

## Cổng M3 (differential một lệnh)
```bash
./script.sh regress
```
- [ ] `evidence/regression/summary.json` → `pass:true` (insecure rò rỉ **và** secure chặn).
- [ ] `./script.sh check` → `node --test` xanh (12 test: detector + assert tĩnh).

## Câu hỏi thảo luận
- Vì sao blacklist luôn thua whitelist/không-nhận-template? Liệt kê ≥3 hướng bypass còn lại.
- Generic error + log nội bộ đánh đổi gì về khả năng debug? Cân bằng thế nào?
- Regression gate ngăn hồi quy kiểu nào nếu ai đó vô tình thêm lại `str(e)`?
