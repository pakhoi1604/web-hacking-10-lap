# Checkpoint 4 — Unit test bảo vệ filter layer (M3 gate)

Xem `../tests/`. CP này liệt kê checklist + verdict kỳ vọng.

## Hồi quy tự động (differential một lệnh)
```bash
./script.sh regress
```
- [ ] `evidence/regression/summary.json` → `pass:true` (insecure rò rỉ **và** secure chặn).
- [ ] Cố ý thêm `author__password_hash` vào `ALLOWED_FILTER_FIELDS` của defense → gate `pass:false` (chứng minh gate bắt hồi quy), rồi revert.

## Unit + static (nhanh, không cần Docker)
```bash
./script.sh check
```
- [ ] `pytest -m "not integration"` xanh: oracle-logic (stub server) + static asserts.
- [ ] Static asserts bắt được nếu ai đó: đưa `password_hash` vào whitelist, trả port về `0.0.0.0`, thêm lại `pg_sleep(` vào defense, hoặc bỏ guard `__main__` của `fuzzing.py`.

## Câu hỏi thảo luận
- Test "insecure phải rò rỉ / secure phải chặn" ngăn được loại hồi quy nào?
- Vì sao gate đọc verdict từ `summary.json` (có freshness) thay vì chỉ tin exit code?
