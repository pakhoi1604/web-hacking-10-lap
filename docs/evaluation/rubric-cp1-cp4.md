# E.3 — Rubric chấm CP1–CP4 dùng chung

> Thiết kế sẵn, chưa thực thi. Tổng quát hóa rubric mẫu Phụ lục C §C.6 thành thang dùng chung cho cả 10 lab. Mỗi CP chấm theo 4 mức 0/1/2/3, kèm bằng chứng mong đợi, luôn phân biệt **attacker-visible** với **ground truth**. Tổng 4 CP = 12 điểm (quy đổi thang 10 khi cần).

## CP1 — Hiểu

| Mức | Tiêu chí | Bằng chứng mong đợi |
|-----|----------|---------------------|
| 0 | Không nêu được kênh tín hiệu | — |
| 1 | Nêu sai hoặc lẫn lộn cơ chế | Chỉ mô tả bề mặt |
| 2 | Nêu đúng kênh tín hiệu nhưng chưa liên hệ invariant | Xác định đúng attacker-visible |
| 3 | Giải thích đúng vì sao metadata/lỗi trở thành kênh và invariant bị vi phạm | Phân biệt rõ tín hiệu vs secret |

## CP2 — Vận dụng

| Mức | Tiêu chí | Bằng chứng mong đợi |
|-----|----------|---------------------|
| 0 | Không tái hiện được oracle | — |
| 1 | Dự đoán/thao tác sai, không có bằng chứng | Response rời rạc, không nhất quán |
| 2 | Tái hiện oracle đúng một phần, thiếu bằng chứng lưu lại | Có response nhưng chưa xác nhận |
| 3 | Tái hiện oracle chính xác, lưu bằng chứng attacker-visible | Log/response/timing đủ để phân loại |

## CP3 — Phân tích

| Mức | Tiêu chí | Bằng chứng mong đợi |
|-----|----------|---------------------|
| 0 | Không phân tích được thành phần | — |
| 1 | Mô tả rời rạc, không tách được lớp bằng chứng | Nhầm ground truth thành oracle |
| 2 | Phân tích đúng payload/kênh, tách bằng chứng chưa đầy đủ | Tách được phần lớn attacker-visible |
| 3 | Phân tích đầy đủ và tách rạch ròi attacker-visible vs ground truth | Chỉ dùng tín hiệu phía tấn công làm oracle |

## CP4 — Đánh giá

| Mức | Tiêu chí | Bằng chứng mong đợi |
|-----|----------|---------------------|
| 0 | Không phân loại được biện pháp | — |
| 1 | Nhầm che triệu chứng thành vá gốc | Không nêu invariant |
| 2 | Phân loại đúng nhưng thiếu lập luận hồi quy | Nêu vá gốc, thiếu positive control |
| 3 | Phân loại đúng, lập luận invariant + cổng hồi quy (gồm positive control) | Chứng minh vá khôi phục invariant, không chỉ che oracle |

## Phiếu chấm trống (scoring sheet)

Một người học × một lab; ô điểm để trống khi in.

| Checkpoint | Điểm (0–3) | Đạt (0/1) | Ghi chú bằng chứng |
|------------|-----------|-----------|--------------------|
| CP1 — Hiểu | | | |
| CP2 — Vận dụng | | | |
| CP3 — Phân tích | | | |
| CP4 — Đánh giá | | | |
| **Tổng (/12)** | | | Người chấm: ______  Ngày: ______ |
