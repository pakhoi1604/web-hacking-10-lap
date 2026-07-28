# Bộ công cụ đánh giá sư phạm (thiết kế sẵn, chưa thực thi)

Thư mục này chứa bản **source-of-truth** dạng Markdown của bộ công cụ đánh giá, song sinh với Phụ lục E của luận văn (`docs/thesis/content/20-phu-luc-cong-cu-danh-gia.tex`).

> **HONESTY:** Đây là công cụ *được thiết kế*, **chưa thực thi trên người học**. Không có kết quả, không có con số thu thập. Mọi bảng là đề mục, khóa chấm, rubric và lược đồ ở dạng khuôn mẫu.

## Nội dung

| File | Tương ứng Phụ lục E | Mô tả |
|------|---------------------|-------|
| `blueprint.md` | E.1 | Ma trận chuẩn đầu ra × checkpoint × câu hỏi |
| `pretest-posttest-bank.md` | E.2 | Ngân hàng đề pre/post đồng dạng (L1, L6, L8) + template 7 lab còn lại |
| `rubric-cp1-cp4.md` | E.3 | Rubric chấm CP1–CP4 dùng chung + phiếu chấm trống |
| `self-assessment-survey.md` | E.4 | Phiếu tự đánh giá năng lực + thang tải nhận thức |
| `pilot-protocol.md` | (giao thức pilot) | Thiết kế một-nhóm pretest–posttest, quy trình, phân tích, đe dọa tính giá trị |
| `data-template.csv` | E.5 | Header lược đồ dữ liệu, không có dòng dữ liệu |

## Liên kết luận văn

- Mô tả pilot: §5.6 / `Mục~\ref{sec:eval-design}` trong chương đánh giá.
- Bộ công cụ đầy đủ: Phụ lục E — `docs/thesis/content/20-phu-luc-cong-cu-danh-gia.tex`.
- Rubric gốc được tổng quát hóa từ: Phụ lục C §C.6 — `docs/thesis/content/18-phu-luc-lab-guide-mau.tex`.

## Cách chạy pilot (khi triển khai)

1. In pre-test từ `pretest-posttest-bank.md` (chỉ cột đề, ẩn khóa chấm).
2. Người học làm lab theo `lab/labXX/guide.md`; người chấm dùng `rubric-cp1-cp4.md`.
3. Phát post-test (biến thể đồng dạng) và `self-assessment-survey.md`.
4. Nhập dữ liệu vào bản sao `data-template.csv`.
5. Phân tích theo công thức ở `pilot-protocol.md` (normalized gain, Cohen's d, Wilcoxon, pass-rate).

## Ghi chú đồng bộ (sync)

Các file ở đây và Phụ lục E phải **trùng nội dung** (cùng đề, cùng khóa chấm, cùng mức rubric). Khi sửa một bên, cập nhật bên còn lại trong cùng commit.
