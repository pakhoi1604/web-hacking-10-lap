# Setup — Lab 02 ORM Leak

## Prerequisites
- Docker Engine + Docker Compose v2 (`docker compose version`).
- Python 3 với `venv` (`python3 -m venv --help`) — host-side pytest + oracle.
  `script.sh` tự tạo `tests/.venv` từ `tests/requirements.txt` (pinned) ở lần chạy đầu.

## Hostnames / ports (chỉ bind localhost)
- Insecure victim: `http://127.0.0.1:5002` (Django REST, `docker-compose.yml`).
- Secure defense:  `http://127.0.0.1:5003` (Django REST, `docker-compose.secure.yml`).
- Health endpoint: `/api/health/`. Search: `/api/stories/search/`, timing: `/api/stories/search/timing/`.

## Bring-up
```bash
./script.sh up          # victim (5002)
./script.sh up-secure   # defense (5003)
```
Compose healthcheck poll `/api/health/` (chờ migrate + seed xong).

## Teardown / reset
```bash
./script.sh down            # dừng victim
./script.sh down-secure     # dừng defense
./script.sh reset           # down -v + rebuild victim (seed lại sạch)
./script.sh reset-secure    # down -v + rebuild defense
```

## Chạy exploit / gate / test
```bash
./script.sh run          # oracle vs victim  → evidence/insecure/summary.json
./script.sh run-secure   # oracle vs defense → evidence/secure/summary.json
./script.sh regress      # M3 gate 1 lệnh (dựng cả 2, differential)
./script.sh check        # compose config + pytest -m "not integration"
```

## Ethical boundary
Chỉ chạy localhost / private Docker network. Không phơi dịch vụ ra Internet; không dùng oracle trên hệ thống ngoài nếu chưa có uỷ quyền văn bản. Xem "Ethical Use" đầu `guide.md`.
