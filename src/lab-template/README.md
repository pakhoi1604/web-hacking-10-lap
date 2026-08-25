# Micro-lab Template — Web Hacking Practice Labs

Template này giúp sinh viên tạo micro-lab theo **hợp đồng chung** của bộ 10 lab:
local-only, dữ liệu giả lập, insecure/secure, bằng chứng đúng vị trí attacker,
đối chứng và hồi quy ghép cặp. Template không bắt buộc Flask, Nginx, observer,
trình duyệt hay một topology cố định.

## Bắt đầu

Yêu cầu: Docker Engine/Desktop, Python 3 có `venv`, `pip`, và Bash/WSL. Lần
chạy đầu cần mạng để tải test package, image và dependency.

```bash
cp -r src/lab-template src/lab11-ten-ky-thuat
cd src/lab11-ten-ky-thuat
cp .env.example .env
# Bắt buộc: sửa LAB_ID thành ID duy nhất/hợp lệ và LAB_PORT thành cổng còn trống.
./script.sh config
./script.sh up
```

Sau khi thay cơ chế mẫu bằng kỹ thuật cần nghiên cứu:

```bash
./script.sh test
./script.sh regression
```

`regression` phải chứng minh đồng thời: insecure tái hiện cơ chế, secure loại bỏ
cơ chế, luồng hợp lệ còn chạy, đối chứng âm không tạo tín hiệu giả và bằng chứng
thuộc đúng lần chạy hiện tại. Dùng [`guide.md`](guide.md) làm hướng dẫn của lab;
ghi phiên bản và mức bằng chứng trong [`reproducibility.md`](reproducibility.md).
Runner và Compose cùng đọc `LAB_ID`, `LAB_PORT` từ `.env`; biến môi trường tiến
trình được quyền ghi đè. Probe luôn dùng `http://127.0.0.1:$LAB_PORT`.

## Hai lớp cần phân biệt

1. **Hợp đồng ổn định:** `lab.yaml`, `script.sh`, ranh giới an toàn, đường dẫn
   evidence và cấu trúc `evidence/regression/summary.json`.
2. **Adapter thay thế được:** runtime, Compose services, attacker, proxy, browser,
   parser, observer và hạ tầng phụ trợ.

Mã/Compose là sự thật thực thi. `lab.yaml` là metadata được contract test kiểm tra;
không phải DSL tự sinh topology.

## Cấu trúc

```text
lab.yaml                    metadata và hợp đồng lab
docker-compose.yml          topology insecure mặc định
docker-compose.secure.yml   overlay defense mặc định
script.sh                   lifecycle + test + regression
script.ps1                  lifecycle Docker trên Windows
victim/                     adapter dễ tổn thương
defense/                    adapter vá nguyên nhân gốc
attacker/                   probe/client/page tùy kỹ thuật
infra/                      gateway, DNS, cache, registry... tùy chọn
observer/                   ground truth tùy chọn, không publish ra attacker
fixtures/                   corpus, fake data, trace tùy chọn
tests/                      contract + paired regression
evidence/                   insecure / secure / regression
guide.md                    hướng dẫn sinh viên
reproducibility.md          profile phiên bản và bằng chứng
docs/CP1.md ... CP4.md      checkpoint nhận thức
```

Vai trò bắt buộc về logic là victim, defense và tests. Các thư mục còn lại chỉ
giữ khi cơ chế cần chúng.

## Chọn topology và chiến lược secure

| Trường hợp | `topology` | `secure_strategy` | Tham chiếu |
|---|---|---|---|
| Web app thông thường | `application` | `overlay` hoặc `separate-stack` | Lab 01–04 |
| Browser/side-channel | `browser` | `overlay` | Lab 06, 08 |
| Proxy/capability mạng | `proxy` | `overlay` | Lab 09 |
| Hai parser/runtime | `multi-parser` | `overlay` | Lab 10 |
| Windows hoặc profile ngoài Compose | `external-platform` | `external-profile` | Lab 05 |
| So sánh dependency dễ tổn thương/đã vá | phù hợp cơ chế | `version-pair` | Lab 07 |

Overlay là ví dụ mặc định, không phải yêu cầu bắt buộc. Dù chọn chiến lược nào,
giữ nguyên command surface `up`, `secure`, `test`, `regression`.

## Command contract

| Lệnh | Ý nghĩa |
|---|---|
| `up` | dựng insecure stack |
| `down` | hạ stack |
| `reset` | `down -v` project hiện tại rồi dựng lại insecure stack |
| `logs` | xem log |
| `config` | kiểm tra base và secure Compose |
| `secure` | dựng defense theo chiến lược đã chọn |
| `test` | static/unit/contract tests |
| `regression` | fresh insecure/secure paired gate |

PowerShell cung cấp lifecycle Docker. Test và regression mặc định chạy qua Bash/WSL
vì test adapter của từng kỹ thuật có thể dùng Node, Python, Go hoặc browser runner.

## Ranh giới bắt buộc

- Chỉ publish cổng qua `127.0.0.1` theo mặc định.
- Mọi bí mật, metadata, registry và đích nội bộ đều là giả lập.
- Attacker chỉ chạy checkpoint cố định; không nhận host/range tùy ý để quét.
- Oracle chỉ dùng dữ liệu attacker thật sự thấy. Log/trace/marker là ground truth riêng.
- Secure phải khôi phục invariant; tắt dịch vụ hoặc làm nhiễu tín hiệu không được tính là vá đạt.
- Container không tự động là sandbox tuyệt đối; kiểm tra port, volume, capability và network.

`reset`/`regression` chỉ xóa volume của Compose project mang tên `LAB_ID`. Dùng
ID duy nhất cho mỗi bản copy và chỉ chạy từ đúng thư mục lab.

## Hợp đồng adaptation của regression

Khi đổi kỹ thuật, sửa đồng bộ `tests/attack_cases.py` và `runner/run.py`: khai báo
exact signature cho attack/positive/negative control; thay collector ground truth
bằng log/trace/marker nội bộ liên kết qua request ID; giữ ground truth riêng tại
`evidence/<mode>/ground-truth.json`; giữ kiểm tra image theo mode, freshness,
atomic write và lock. Response tĩnh `200`, service chết ổn định hoặc chỉ “không
còn phân biệt” không đủ pass nếu thiếu semantic control và root-cause assertion.

## Maturity

`core|extension` mô tả chi phí triển khai; `M0|M1|M2|M3` mô tả độ mạnh bằng
chứng. Hai trục độc lập và `maturity_target` chỉ là mục tiêu. Xem
[`reproducibility.md`](reproducibility.md) và [`evidence/README.md`](evidence/README.md)
trước khi báo mức đạt được.
