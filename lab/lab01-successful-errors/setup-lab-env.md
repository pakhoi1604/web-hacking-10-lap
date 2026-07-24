# Setup — Lab 01 Successful Errors

## Prerequisites
- Docker Engine + Docker Compose v2 (`docker compose version`).
- Node.js ≥ 18 (`node --version`) cho exploit runner + regression gate.
- (Tuỳ chọn) OWASP ZAP để chặn/replay thủ công — không bắt buộc cho lab.

## Hostnames / ports
- Insecure victim: `http://127.0.0.1:5000` (nginx → Flask victim:5000).
- Secure defense:  `http://127.0.0.1:5001` (nginx → Flask defense:5001).
- Cả hai chỉ bind `127.0.0.1` (an toàn, không phơi mạng ngoài).

## Bring-up
```bash
./script.sh up          # victim
./script.sh up-secure   # defense
```
Healthcheck (compose) chờ Flask trả 200 trước khi coi là healthy; exploit runner cũng tự poll.

## Teardown / reset
```bash
./script.sh down            # dừng victim
./script.sh down-secure     # dừng defense
./script.sh reset           # down -v + rebuild victim (xoá state)
./script.sh reset-secure    # down -v + rebuild defense
```

## Logs
Log nginx nằm trên tmpfs trong container (tránh vấn đề quyền ghi host):
```bash
./script.sh logs           # victim stack
./script.sh logs-secure    # defense stack
```

## Ethical boundary
Chỉ chạy localhost / private Docker network. Không phơi dịch vụ ra Internet, không dùng payload trên hệ thống ngoài nếu chưa có uỷ quyền bằng văn bản. Xem thêm phần "Ethical Use" đầu `guide.md`.
