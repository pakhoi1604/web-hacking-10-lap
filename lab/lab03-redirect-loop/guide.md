# Lab03 Guide — MangaSync Navigation & State Pipeline (Redirect-Loop SSRF)

## Ethical Use

- Chạy lab **chỉ** trong Docker network nội bộ được cung cấp.
- Không expose service của lab ra Internet; không áp dụng kỹ thuật lên hệ thống
  thật khi chưa được cho phép bằng văn bản.
- Mọi credential, metadata, flag trong lab đều là dữ liệu đào tạo giả lập.
- Mục tiêu là phân tích logic, thiết kế bản vá và kiểm thử hồi quy — không phải
  khai thác ngoài phạm vi.

Tổng quan hệ thống + luồng dữ liệu nghiệp vụ: xem [`readme.md`](readme.md).
Thiết lập môi trường: xem [Lab 03 trong docs/setup-lab-env.md](../../docs/setup-lab-env.md#lab-03--redirect-loop-mangasync-navigation--state-pipeline).
Thuật ngữ chung: [docs/glossary.md](../../docs/glossary.md).

## Objective

Chứng minh chuỗi **SSRF qua redirect loop**: endpoint `/auth/callback` nhận
`return_url` do người dùng kiểm soát và thực hiện server-side fetch. WAF chỉ lọc
URL ban đầu, nên một redirect chain hợp lệ (giới hạn ~12 hops) đưa ứng dụng vào
**diagnostic state** làm lộ role và credential của IMDS (`169.254.169.254`), rồi
mở rộng tác động sang MinIO/S3.

## Prerequisites

- Stack đã chạy (insecure mode) theo docs/setup-lab-env.md.
- Demo account: `user` / `manga2024`.
- Health: `curl http://127.0.0.1:5003/health` trả `"mode": "insecure"`.

## Checkpoint walkthrough

Mỗi checkpoint có tài liệu chi tiết trong `docs/`. Guide này là bản đồ tổng thể;
làm theo từng file để có payload và lời giải đầy đủ.

| CP | Mục tiêu | Chi tiết |
|----|----------|----------|
| CP1 | Xác định bề mặt tấn công: endpoint nhận `return_url` gây server-side fetch; mục tiêu nội bộ = IMDS `169.254.169.254`. | [docs/CP1.md](docs/CP1.md) |
| CP2 | Thăm dò redirect pipeline qua `redirect-server`; xác định `MAXREDIRS` và chứng minh WAF chỉ chặn URL đầu. | [docs/cp2.md](docs/cp2.md) |
| CP3 | Dựng redirect chain đi qua trạng thái chưa định nghĩa → diagnostic state → đọc `security-credentials/` (role). | [docs/cp3.md](docs/cp3.md) |
| CP4 | Dùng role ở CP3 để đọc credential IMDS (`AccessKeyId`, `SecretAccessKey`). | [docs/cp4.md](docs/cp4.md) |
| CP5 | Phân tích nguyên nhân gốc + kiểm chứng bản vá (allowlist, per-hop validation, network isolation). | [docs/cp5.md](docs/cp5.md) · [docs/defense.md](docs/defense.md) |
| Bonus | Mở rộng tác động sang storage: đăng nhập MinIO Console bằng credential đã thu được. | [docs/plus.md](docs/plus.md) |

## Verify (checkpoints)

Với stack insecure đang chạy:

```bash
./tests/test_checkpoints.sh      # kỳ vọng [PASS] CP1..CP6
```

Script tách credential leak thành CP6 để kiểm thử chi tiết hơn so với mission
CP1–CP5 mô tả trong `readme.md`.

## Defense & regression

Secure Mode build từ `defense/` (allowlist + per-hop validation + egress
control). Xem [docs/defense.md](docs/defense.md).

```bash
docker compose -f docker-compose.secure up --build -d
curl http://127.0.0.1:5003/health            # "mode": "secure"
./tests/test_secure.sh                        # xác nhận không còn lộ credential/FLAG/IMDS
```

Quay lại insecure: `docker compose -f docker-compose.secure down && docker compose up --build -d`.

## Core message

> Đừng giả định mọi mã trạng thái HTTP 3xx đều được xử lý an toàn và đồng nhất.
> Những trạng thái ít phổ biến hoặc đã cũ (như 305) thường bị bỏ qua trong logic
> nghiệp vụ, tạo ra error states mà qua đó thông tin nhạy cảm có thể bị trích xuất
> gián tiếp. Hệ thống mô phỏng theo **EC2** và **S3**.
