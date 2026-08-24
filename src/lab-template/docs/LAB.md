# Lab <ID> — <Tên kỹ thuật>

> Khung tài liệu một lab. Điền các mục dưới; giữ đúng thứ tự để khớp với runner,
> tests và chương báo cáo. Mọi tài nguyên nhạy cảm là **dữ liệu giả lập**.

## 1. Mô tả vấn đề & mô hình đe dọa
- **Nguồn gốc:** <tác giả, tiêu đề, URL — PortSwigger Top 10 2025 ref>
- **Nhóm invariant:** <oracle-leak | representation-gap | network-capability | cache-state>
- **Tài sản cần bảo vệ (giả lập):** …
- **Năng lực & giới hạn của attacker:** attacker quan sát được gì / KHÔNG có quyền gì …
- **Điều kiện tiền đề:** …

## 2. Cơ chế kỹ thuật
- **Invariant bị phá vỡ:** … (một câu — đây là trọng tâm)
- **Oracle / logic gap:** attacker suy ra bí mật từ tín hiệu quan sát nào?
- **Vì sao khó phát hiện / điều kiện giới hạn:** …

## 3. Thiết kế lab
- **Kiến trúc:** (sơ đồ vector — KHÔNG dùng ASCII trong báo cáo cuối)
  `attacker → gateway :8080 → {/insecure, /secure} ; observer (nội bộ)`
- **Thành phần:** victim-insecure / victim-secure(defense) / gateway / observer / tests
- **Dữ liệu & ngữ cảnh:** …
- **Điều kiện chạy & phép đo:** kênh quan sát của attacker là <status | len | timing | …>

### Checkpoint (khớp `lab.yaml`)
| CP | Nhiệm vụ | Bằng chứng cần nộp | Bloom | CLO | WSTG |
|----|----------|--------------------|-------|-----|------|
| CP1 | Quan sát | request/response, log rid | Understand | | |
| CP2 | Tái hiện oracle đúng threat model | bảng feature/probe | Apply | | |
| CP3 | Vá nguyên nhân gốc | diff mã/cấu hình + giải thích | Analyze | | |
| CP4 | Hồi quy secure mode | kết quả test + bảng trước/sau | Evaluate | | |

## 4. Phòng thủ & giảm thiểu
- **Bản vá gốc (khôi phục invariant):** …
- **Phân biệt xử-gốc vs. che-triệu-chứng:** biện pháp nào chỉ giảm tác động? …
- **Defense-in-depth (lớp bổ sung):** …

## 5. Bài học thực tế
- Kiến trúc / kiểm thử / DevSecOps …

## 6. Tái lập (điền vào `lab.yaml > pinned`)
- Runtime / framework / gateway / browser (nếu có) … **pin phiên bản chặt**.

## 7. Cách chạy
```bash
cp .env.example .env         # pin phiên bản cho lần chạy này
make run                     # up → test insecure+secure → evidence/report.json
make debug                   # (tùy chọn) xem timeline observer theo request-id
```
