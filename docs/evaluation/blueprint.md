# E.1 — Ma trận blueprint: chuẩn đầu ra × checkpoint × câu hỏi

> Thiết kế sẵn, chưa thực thi. Bảng chứng minh *độ bao phủ thiết kế* của bốn mức nhận thức.

Bốn checkpoint theo thang Bloom:

- **CP1 — Hiểu (Understand)**
- **CP2 — Vận dụng (Apply)**
- **CP3 — Phân tích (Analyze)**
- **CP4 — Đánh giá (Evaluate)**

| CP | Mức Bloom | Loại đề chủ đạo | Mã đề theo lab (L1 / L6 / L8) |
|----|-----------|-----------------|-------------------------------|
| CP1 | Hiểu | MCQ, câu hỏi khái niệm | L1-Q1, L6-Q1, L8-Q1 |
| CP2 | Vận dụng | Dự đoán oracle/kết quả, short-answer | L1-Q2, L6-Q2, L8-Q2 |
| CP3 | Phân tích | Phân tích payload/kênh kề, tách attacker-visible vs ground truth | L1-Q3, L6-Q3, L8-Q3 |
| CP4 | Đánh giá | Phân loại biện pháp vá gốc vs che triệu chứng | L1-Q4, L6-Q4, L8-Q4 |

**Ghi chú:**

- Mỗi mã đề có một cặp đồng dạng (isomorphic) pre/post: cùng construct, khác bề mặt (xem `pretest-posttest-bank.md`).
- Bảy lab còn lại (L2–L5, L7, L9, L10) được sinh từ **template stem** trong `pretest-posttest-bank.md`, giữ nguyên bốn mức CP.
