# Checkpoint 2 — Blind extraction (kiểm chứng oracle)

Xem `../guide.md` + `../tests/orm_oracle.py`. CP này liệt kê checklist + verdict kỳ vọng.

## Boolean oracle
- [ ] Trích `FLAG{1st_flag_orm_user_leak}` từ `password_hash` qua `author__password_hash__startswith` từng ký tự.
- [ ] Trích `FLAG{2nd_flag_orm_secret_leak}` từ `reset_token` qua 2-hop `author__secrets__reset_token__startswith`.

## Timing oracle (bằng chứng phụ)
- [ ] `/api/stories/search/timing/` chậm ~0.5s khi filter khớp (`pg_sleep`), nhanh khi không → suy ra hit/miss dù response bị che.

## Kiểm chứng tự động
```bash
./script.sh up && ./script.sh run
```
- [ ] `evidence/insecure/summary.json` → `flag1Leaked:true`, `flag2Leaked:true`, `leaked:true`.

## Câu hỏi thảo luận
- Vì sao blind extraction không cần SQLi vẫn lấy được bí mật?
- Ở tầng log/detect: chuỗi request `__startswith` tăng dần là dấu hiệu gì?
