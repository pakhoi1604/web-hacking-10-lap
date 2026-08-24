# Micro-lab Template — Web Hacking Practice Labs

Bộ khung tái sử dụng để SV dựng một **micro-lab** an toàn, tái lập được cho một
kỹ thuật web hacking — kế thừa mô hình của khóa luận: 6 thành phần, tiến trình
4 bước, cặp **insecure/secure** có **regression**, và **evidence separation**.

## Dựng một lab mới trong 5 bước
1. `cp -r lab-template/ labs/LAB07-<ten-ky-thuat>/`
2. Điền **`lab.yaml`** (threat model, checkpoint, phiên bản pin, ánh xạ Bloom/CLO/WSTG).
3. Viết logic **`victim-insecure/app/server.py`** (tạo oracle/logic gap).
4. Viết bản vá gốc **`victim-secure/app/server.py`** (khôi phục invariant).
5. Sửa **`attacker/probe.py`** + **`tests/`** cho đúng kênh quan sát → `make run`.

## Cấu trúc
```
lab.yaml               # khai báo duy nhất; mọi công cụ đọc từ đây
docker-compose.yml     # local-only; observer không publish ra host
gateway/               # định tuyến /insecure /secure, gắn X-Request-ID
victim-insecure/       # logic KHÔNG an toàn cần nghiên cứu
victim-secure/         # bản vá NGUYÊN NHÂN GỐC (defense)
attacker/              # probe — đo ĐÚNG vị trí attacker (không đọc log)
observer/              # timeline theo request-id — ground truth cho giảng viên
tests/                 # test_insecure (tái hiện) + test_secure (hồi quy)
runner/                # up → test → evidence/report.json + metadata phiên bản
docs/LAB.md            # khung tài liệu một lab
docs/REPORT_SECTION.md # khung mục chương báo cáo
```

## Ranh giới an toàn (bắt buộc, không được nới)
- **Local-only by default:** chỉ bind `127.0.0.1`; không cấu hình công khai mặc định.
- **Fake targets:** mọi tài nguyên nhạy cảm là giả lập.
- **Controlled capability:** probe/runner chỉ chạy checkpoint đã định nghĩa; không phải scanner.
- **Evidence separation:** oracle đo từ vị trí attacker; log/observer chỉ là ground truth.
- **Defense required:** mỗi lab phải có secure mode + cách kiểm chứng bản vá.
> Container KHÔNG tạo ranh giới an toàn tuyệt đối — luôn kiểm tra port/network từng lab.

## Checklist "một lab đạt"
- [ ] `lab.yaml` đầy đủ: threat model, 4 checkpoint, phiên bản pin, ánh xạ Bloom/CLO/WSTG.
- [ ] `make run` → `test_insecure` PASS (oracle tái hiện) **và** `test_secure` PASS (oracle biến mất).
- [ ] Bản vá khôi phục **invariant**, không chỉ làm nhiễu phép đo.
- [ ] Sơ đồ kiến trúc là hình vector (không ASCII) trong báo cáo cuối.
- [ ] Đã điền một dòng vào ma trận so sánh + bảng ánh xạ CLO/PLO + ma trận maturity.
- [ ] Nếu cần Windows/.NET: đặt `optional_platform: true` và kèm recorded trace/fixture.

## Mở rộng lên CI (tùy chọn)
Đưa `python runner/run.py` vào một job GitHub Actions theo ma trận phiên bản đã pin;
fail khi secure mode tái xuất hiện oracle hoặc insecure mode không còn tái hiện.
Bảo vệ CI như thành phần đặc quyền: quyền token tối thiểu, image/dependency pin,
không thực thi mã không tin cậy với quyền ghi.
