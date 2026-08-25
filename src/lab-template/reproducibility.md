# Reproducibility Manifest — Lab <ID>

## Phạm vi bằng chứng

Tài liệu này ghi profile mà kết luận của lab có hiệu lực. Có regression script
không tự động đồng nghĩa M3; cần môi trường pin, đối chứng tự động, evidence mới
và bản kê khai có thể tái lập.

## Profile cần điền

| Thành phần | Phiên bản/digest | Tệp khóa hoặc nguồn |
|---|---|---|
| Runtime | `<version>` | `victim/Dockerfile`, `defense/Dockerfile` |
| Framework/parser/proxy | `<version>` | `<lock file/config>` |
| Browser/OS nếu có | `<version/profile>` | `<runner image/setup doc>` |
| Compose images | `<immutable digest>` | `docker compose -p <LAB_ID> images` |
| Corpus/fixture | `<hash/version>` | `fixtures/` |

Thay mutable image tags bằng digest trước khi tuyên bố đạt M3.

## Quy trình tái lập

```bash
cp .env.example .env
# Sửa LAB_ID thành ID duy nhất/hợp lệ và LAB_PORT thành cổng loopback còn trống.
./script.sh config
./script.sh reset
./script.sh test
./script.sh regression
```

`reset` dùng `down -v` và xóa volume của đúng project `LAB_ID`. Chỉ chạy từ thư
mục lab, không dùng chung ID giữa các bản copy. Regression tự
dựng fresh insecure và secure stack, ghi evidence rồi hạ stack.

Máy chạy cần Python 3, `venv`, `pip`, Bash/WSL và Docker. Lần đầu cần mạng để
tải test package, base image và dependency.

## Hợp đồng tối thiểu

- Insecure: oracle/hiệu ứng phụ phải tái hiện.
- Secure: cùng input không còn tạo oracle/hiệu ứng phụ.
- Positive/negative control: khớp semantic signature đã khai báo, không chỉ có response.
- Attacker evidence và ground truth lưu tách biệt.
- Ground truth kiểm log/trace/marker theo request ID mà không làm oracle attacker.
- `summary.json` có strict schema, bounded timestamp, run ID, boolean expected/observed
  và image identity được gắn nhãn theo từng mode.

## Maturity audit

| Mức | Điều kiện |
|---|---|
| M0 | Thiết kế, chưa có bằng chứng chạy |
| M1 | Cơ chế insecure quan sát thủ công |
| M2 | Insecure/secure + positive/negative controls + evidence separation |
| M3 | Đối chứng chính tự động + môi trường pin + manifest tái lập |

Lab 10 trong artifact là ví dụ quan trọng: có regression tự động nhưng vẫn M2 vì
quan hệ differential chưa được tái lập độc lập. Ghi đúng mức bằng chứng thực tế.

## Con trỏ evidence

- Raw insecure: `evidence/insecure/` (không commit mặc định).
- Raw secure: `evidence/secure/` (không commit mặc định).
- Gate verdict: `evidence/regression/summary.json` (được phép commit).
- Ground truth bổ sung: `<log/trace/pcap/marker path>`.
