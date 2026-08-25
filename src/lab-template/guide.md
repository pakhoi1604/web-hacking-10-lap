# Lab <ID> — <Tên kỹ thuật>

## Điều kiện tiên quyết

- Chỉ thực hành trên môi trường do bạn sở hữu hoặc được cấp quyền.
- Docker Engine/Desktop; Bash/WSL cho test và regression mặc định.
- Python 3 với `venv` và `pip`; lần đầu cần mạng để tải test package/image/dependency.
- Đọc `lab.yaml` để biết threat model, topology, oracle và evidence contract.

Sau khi copy, tạo `.env`, đổi `LAB_ID` thành ID duy nhất/hợp lệ và chọn
`LAB_PORT` loopback còn trống trước khi chạy lifecycle command.

## 1. Mô hình đe dọa

- Nguồn nghiên cứu: `<tác giả, tiêu đề, URL>`.
- Tài sản giả lập: `<dữ liệu/capability cần bảo vệ>`.
- Năng lực attacker: `<request, browser, client hoặc protocol action>`.
- Giới hạn attacker: không đọc `<log, shell, database, observer>`.
- Invariant: `<một câu về thuộc tính an ninh phải luôn đúng>`.

## 2. Kiến trúc và cơ chế

- Topology: `<application|browser|proxy|multi-parser|external-platform>`.
- Secure strategy: `<overlay|separate-stack|version-pair|external-profile>`.
- Oracle attacker quan sát: `<status|body|length|timing|redirect|stream>`.
- Ground truth của người hướng dẫn: `<log|trace|pcap|marker|state>`.
- Điều kiện phiên bản/môi trường: `<runtime, framework, browser, OS>`.

## 3. Thực hành theo checkpoint

| CP | Mục tiêu | Bằng chứng |
|---|---|---|
| CP1 — Hiểu | Xác định threat model, invariant, tiền đề | Bảng điều kiện/sơ đồ |
| CP2 — Vận dụng | Tái hiện cơ chế từ vị trí attacker | Request/response hoặc feature table |
| CP3 — Phân tích | Đối chiếu oracle với ground truth và đối chứng âm | Log/trace/marker tách riêng |
| CP4 — Đánh giá | Chạy paired regression và đánh giá vá gốc | `evidence/regression/summary.json` |

Chi tiết câu hỏi và tiêu chí nộp nằm trong `docs/CP1.md` đến `docs/CP4.md`.

## 4. Cách chạy

```bash
./script.sh config
./script.sh up          # insecure
./script.sh test        # contract/unit
./script.sh secure      # defense
./script.sh regression  # tự dựng fresh stack cho cả hai mode
```

Sau regression, stack mặc định ở trạng thái đã hạ. Không dùng bằng chứng cũ:
runner kiểm `runId` và timestamp của lần chạy hiện tại.
Runner cũng kiểm exact semantic signature, image identity theo mode và ground
truth tách riêng. Khi đổi kỹ thuật, cập nhật đồng bộ `tests/attack_cases.py`,
probe/oracle và collector log/trace; không hạ tiêu chí thành “HTTP có trả lời”.

## 5. Phòng thủ

- Vá nguyên nhân gốc: `<invariant được khôi phục ở đâu>`.
- Đối chứng dương: `<chức năng hợp lệ phải còn hoạt động>`.
- Đối chứng âm: `<input gần giống nhưng không được tạo oracle>`.
- Defense-in-depth: `<giảm tác động nhưng không thay thế bản vá gốc>`.

## 6. Troubleshooting

- `config` lỗi: kiểm Compose path sau khi đổi topology.
- Insecure không tái hiện: profile phiên bản không còn thỏa điều kiện; không ép oracle xuất hiện.
- Secure “pass” vì service chết: positive control phải làm regression fail.
- Timing nhiễu: thêm baseline, mẫu lặp và phân phối; chưa đủ bằng chứng thì giữ M2.
- Port bận: chọn `LAB_PORT` khác; probe không nhận host tùy ý.
- `reset`/`regression` dùng `down -v`, chỉ xóa volume của Compose project `LAB_ID`.
