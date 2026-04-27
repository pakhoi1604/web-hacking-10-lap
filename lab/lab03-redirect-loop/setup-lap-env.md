# Thiết lập môi trường Lab03

Tài liệu này hướng dẫn khởi động môi trường **MangaSync Navigation & State Pipeline** trên máy local bằng Docker Compose.

Lab chỉ phục vụ mục đích học tập trong môi trường kiểm soát. Không expose các service của lab ra Internet và không áp dụng kỹ thuật trong lab lên hệ thống thật khi chưa có sự cho phép.

---

## 1. Yêu cầu

Máy chạy lab cần có:

```text
Docker
Docker Compose plugin
curl
bash
Python 3
```

Kiểm tra nhanh:

```bash
docker --version
docker compose version
curl --version
python --version
```

Nếu máy dùng lệnh `python3` thay vì `python`, hãy tạo alias phù hợp hoặc chỉnh lại hàm `b64url` trong các script test trước khi chạy.

---

## 2. Các service trong lab

Docker Compose sẽ tạo các service chính sau:

| Service | Vai trò | Truy cập từ host |
|---|---|---|
| `victim` | Ứng dụng MangaSync và endpoint `/auth/callback` | `http://127.0.0.1:5003` |
| `redirect-server` | Helper tạo redirect chain trong Docker network | Chỉ dùng hostname nội bộ `http://redirect-server:5000` |
| `imds-mock` | Giả lập Instance Metadata Service | Chỉ truy cập nội bộ tại `169.254.169.254` |
| `minio` | Giả lập object storage/S3 | Console tại `http://127.0.0.1:9001` |
| `minio-init` | Khởi tạo bucket và dữ liệu mẫu cho MinIO | Không truy cập trực tiếp |

Các network quan trọng:

```text
lab_public      172.30.0.0/24
cloud_internal  169.254.169.0/24
minio_console   network dành cho MinIO Console
```

Lưu ý: Khi dựng payload hoặc kiểm thử redirect từ phía `victim`, hãy dùng hostname nội bộ `redirect-server`, không dùng `localhost`. Với container `victim`, `localhost` là chính container đó, không phải máy host.

---

## 3. Khởi động lab ở Insecure Mode

`insecure` là mode mặc định của lab.

Chạy foreground để xem log trực tiếp:

```bash
docker compose up --build
```

Hoặc chạy background:

```bash
docker compose up --build -d
```

Kiểm tra trạng thái ứng dụng:

```bash
curl http://127.0.0.1:5003/health
```

Kết quả cần có các trường tương tự:

```json
{
  "ok": true,
  "service": "manga-datasync-gateway",
  "mode": "insecure"
}
```

Mở giao diện web:

```text
http://127.0.0.1:5003
```

Tài khoản demo:

```text
username: user
password: manga2024
```

---

## 4. Kiểm tra checkpoint ở Insecure Mode

Sau khi stack đã chạy, thực thi:

```bash
./tests/test_checkpoints.sh
```

Script này kiểm tra chuỗi hành vi chính của lab:

```text
CP1: Luồng login đi qua /auth/callback và return_url.
CP2: Truy cập trực tiếp IMDS bị chặn.
CP3: Redirect SSRF còn blind nếu chưa kích hoạt diagnostic state.
CP4: Redirect chain đi vào diagnostic state.
CP5: Diagnostic chain làm lộ role trong security-credentials/.
CP6: Diagnostic chain làm lộ credential giả lập.
```

Nếu môi trường đúng, output sẽ có các dòng dạng:

```text
[PASS] CP1 PASS
[PASS] CP2 PASS
[PASS] CP3 PASS
[PASS] CP4 PASS
[PASS] CP5 PASS
[PASS] CP6 PASS
```

Ghi chú: README hiện mô tả mission ở mức tổng quan CP1-CP5 và phần điểm cộng. Script checkpoint tách riêng credential leak thành CP6 để kiểm thử kỹ thuật chi tiết hơn.

---

## 5. MinIO Console cho phần điểm cộng

MinIO Console được expose local tại:

```text
http://127.0.0.1:9001
```
Trong luồng học chính, credential này nên được thu thập từ CP4/CP6 trước khi dùng để đăng nhập MinIO. Phần này dùng để đánh giá tác động khi credential nội bộ bị rò rỉ.

---

## 6. Khởi động Secure Mode

Secure Mode dùng compose file riêng `docker-compose.secure`, build ứng dụng từ thư mục `defense/` thay vì `victim/`.

Khởi động:

```bash
docker compose -f docker-compose.secure up --build -d
```

Kiểm tra mode:

```bash
curl http://127.0.0.1:5003/health
```

Response cần có:

```json
{
  "ok": true,
  "service": "manga-datasync-gateway",
  "mode": "secure"
}
```

Chạy regression test:

```bash
./tests/test_secure.sh
```

Script này xác nhận các response ở Secure Mode không còn làm lộ:

```text
FLAG{
AccessKeyId
SecretAccessKey
FakeSessionToken
169.254.169.254
```

---

## 7. Quay lại Insecure Mode

Nếu trước đó đã chạy Secure Mode, tắt stack hiện tại rồi khởi động lại mặc định:

```bash
docker compose -f docker-compose.secure down
docker compose up --build -d
```

Kiểm tra lại:

```bash
curl http://127.0.0.1:5003/health
```

Trường `mode` cần quay về:

```text
insecure
```

---

## 8. Dừng và reset lab

Dừng container nhưng giữ volume:

```bash
docker compose down
```

Dừng container và xóa volume để reset dữ liệu MinIO:

```bash
docker compose down -v
```

Xem trạng thái container:

```bash
docker compose ps
```

Xem log khi cần debug:

```bash
docker compose logs -f victim
docker compose logs -f redirect-server
docker compose logs -f minio
```

---

## 9. Lỗi thường gặp

### Port 5003 hoặc 9001 đã được sử dụng

Kiểm tra stack hiện tại:

```bash
docker compose ps
```

Dừng stack cũ:

```bash
docker compose down
```

Nếu port vẫn bị chiếm bởi process khác, kiểm tra bằng công cụ của hệ điều hành rồi dừng process đó trước khi chạy lại lab.

### Docker network bị trùng subnet

Lab dùng các subnet:

```text
172.30.0.0/24
169.254.169.0/24
```

Nếu Docker báo lỗi overlap, kiểm tra network hiện có:

```bash
docker network ls
docker network inspect <network-name>
```

Nếu network cũ thuộc chính lab này và không còn container nào sử dụng, có thể xóa:

```bash
docker network rm <network-name>
```

### Health check không trả về `ok: true`

Kiểm tra log của service `victim`:

```bash
docker compose logs victim
```

Sau đó rebuild lại stack:

```bash
docker compose down
docker compose up --build -d
```

### Test script báo lỗi `python: command not found`

Một số máy chỉ có `python3`. Kiểm tra:

```bash
python3 --version
```

Nếu có `python3` nhưng không có `python`, hãy tạo alias trong shell hiện tại:

```bash
alias python=python3
```

Rồi chạy lại script test trong cùng terminal.
