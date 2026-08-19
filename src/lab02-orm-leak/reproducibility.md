# Reproducibility — Lab 02 ORM Leak

Môi trường pin, một lệnh dựng lại toàn bộ bằng chứng M3.

## Yêu cầu
- Docker + Docker Compose v2.
- Python 3 + venv (host). `script.sh` tự bootstrap `tests/.venv` từ `tests/requirements.txt`.

## Pinned environment
- App: `python:3.12-slim@sha256:57cd7c3a7a273101a6485ba99423ee568157882804b1124b4dd04266317710de`, `Django==5.2`, `djangorestframework==3.16.0`, `psycopg2-binary==2.9.10`.
- DB: `postgres:16-alpine@sha256:57c72fd2a128e416c7fcc499958864df5301e940bca0a56f58fddf30ffc07777` (có healthcheck).
- Test layer: `pytest==8.3.4`, `httpx==0.28.1` (xem `tests/requirements.txt`).
- Bind chỉ `127.0.0.1` — victim :5002, defense :5003.

## Chạy nhanh
```bash
./script.sh up && ./script.sh run           # victim → evidence/insecure/summary.json (leaked=true)
./script.sh secure && ./script.sh run-secure     # defense → evidence/secure/summary.json (leaked=false)
```

## Cổng M3 (một lệnh, differential)
```bash
./script.sh regress
```
Dựng victim → oracle trích 2 flag → assert **leaked**; dựng defense → field 403 → assert **không leaked**; ghi `evidence/regression/summary.json`; test fail (exit≠0) nếu sai. Thời gian ~2 phút (2 lần build + extraction).

## Kiểm tra tĩnh + unit (không cần Docker lâu)
```bash
./script.sh check    # docker compose config (cả 2) + pytest -m "not integration"
```

## Kết quả kỳ vọng

| Target | Endpoint | leaked | Cơ chế |
|--------|----------|--------|--------|
| insecure victim | `:5002` | `true`  | filter tuỳ ý → boolean/timing oracle trích `password_hash` + `reset_token` |
| secure defense  | `:5003` | `false` | `ALLOWED_FILTER_FIELDS` → 403; `pg_sleep` gỡ bỏ; rate-limit |

Hai flag: `FLAG{1st_flag_orm_user_leak}` (password_hash), `FLAG{2nd_flag_orm_secret_leak}` (reset_token). `evidence/regression/summary.json` phải `"pass": true`.

## Verdict schema
`evidence/<target>/summary.json`:
```json
{ "target":"...","timestamp":"<ISO>",
  "verdicts":{"flag1Leaked":bool,"flag2Leaked":bool,"fieldBlocked":bool,"timingOracle":bool},
  "leaked":bool,"expectedLeak":bool,"match":bool }
```
Gate đọc verdict từ summary + **từ chối summary cũ** (timestamp < lúc bắt đầu run) để chống false-pass. `timingOracle` là bằng chứng phụ **non-blocking** (dễ flaky); pass/fail chỉ dựa `leaked`.

## Lưu ý: victim và defense dùng CHUNG một Postgres
Hai compose cùng project (thư mục) nên chia sẻ service `db` + volume `pgdata`. Gate `regress` an toàn vì chạy tuần tự và `down -v` giữa hai target (DB seed lại sạch mỗi lần). **Khi chạy tay**, KHÔNG `up` cả hai cùng lúc — chúng dùng chung một DB và `reset`/`down -v` của target này sẽ xoá DB của target kia. Test một target xong hãy `down` trước khi lên target kia.

## Troubleshooting
- **Port 5002/5003 bận**: dừng tiến trình chiếm cổng hoặc đổi mapping trong compose.
- **Gate treo "did not become healthy"**: `docker compose logs victim` — thường do build/migrate lỗi.
- **`fieldBlocked=false` trên secure**: rate-limit (429) che 403 nếu probe sau extraction — runner đã probe field-blocked TRƯỚC extraction để tránh; nếu chạy tay nhiều lần, `./script.sh reset && ./script.sh secure` để xoá rate state.
