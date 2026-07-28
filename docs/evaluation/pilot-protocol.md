# Giao thức pilot (thiết kế, chưa thu thập dữ liệu)

> **HONESTY:** Đây là *kế hoạch* nghiên cứu pilot. Chưa chạy, chưa có người tham gia, chưa có dữ liệu. Mọi ngưỡng dưới đây là tiêu chí thiết kế, không phải kết quả.

## 1. Thiết kế

Thiết kế **một nhóm, đo trước–đo sau** (one-group pretest–posttest). Không có nhóm đối chứng: đây là pilot mô tả nhằm kiểm tra tính khả dụng của công cụ và ước lượng sơ bộ mức tiến bộ, không nhằm suy luận nhân quả mạnh.

## 2. Mẫu (sample)

- Đối tượng: sinh viên đã/đang học học phần An Ninh Mạng Máy Tính.
- Cỡ mẫu pilot: nhỏ, mang tính thăm dò (khai báo cỡ thực tế khi triển khai; pilot thường ~10–30). Không cố định con số ở đây.
- Chọn mẫu thuận tiện; ghi rõ hạn chế về tính đại diện.

## 3. Quy trình (procedure)

1. Đồng ý tham gia + pre-test (ẩn khóa chấm) — đo nền kiến thức.
2. Người học thực hiện lab theo `lab/labXX/guide.md`.
3. Người chấm áp dụng `rubric-cp1-cp4.md` (CP1–CP4 pass 0/1, điểm 0–3).
4. Post-test (biến thể đồng dạng) + `self-assessment-survey.md` (self-efficacy + mental effort).
5. Nhập liệu vào bản sao `data-template.csv`.

## 4. Đo lường (measures)

| Biến | Nguồn | Kiểu |
|------|-------|------|
| pre_total, post_total | pre/post-test (thang 100) | số 0–100 |
| cp1_pass … cp4_pass | rubric | nhị phân 0/1 |
| time_min | quan sát | số |
| selfeff_cp1 … cp4 | khảo sát | 1–5 |
| mental_effort | thang Paas | 1–9 |

## 5. Phân tích (chỉ công thức, chưa áp dụng số)

- **Normalized gain (Hake):** `g = (post − pre) / (100 − pre)`.
- **Cohen's d (paired):** `d = mean(post − pre) / sd(post − pre)`.
- **Kiểm định cặp:** paired t-test khi hiệu số ~ chuẩn; nếu không, Wilcoxon signed-rank `W = Σ sgn(dᵢ)·Rᵢ` (Rᵢ = hạng của |dᵢ| trên hiệu số ≠ 0).
- **Pass-rate theo CP:** `pass_rate_CPk = (1/N) Σ cpk_pass`.
- **Bổ trợ (tùy chọn):** Spearman giữa `mental_effort` và `g` (mô tả).

## 6. Đe dọa tính giá trị (threats to validity)

- **Nội tại:** không có nhóm đối chứng → testing effect / maturation không tách được; giảm nhẹ bằng đề pre/post đồng dạng khác bề mặt.
- **Ngoại tại:** mẫu thuận tiện nhỏ → hạn chế khái quát hóa.
- **Cấu trúc (construct):** hoàn thành checkpoint ≠ đạt learning outcome; self-report có thiên lệch mong đợi xã hội.
- **Độ tin cậy oracle:** kết quả lab phụ thuộc profile đã pin (phiên bản Chromium/parser/thư viện) — ghi lại phiên bản mỗi lần chạy.

## 7. Tiêu chí thành công (của pilot, không phải kết quả)

- Công cụ dùng được: người học và người chấm hoàn thành pre/post + rubric mà không mơ hồ nghiêm trọng.
- Đề phân biệt được: mỗi mức CP có phổ điểm không sàn/trần toàn bộ.
- g > 0 ở đa số người học (chỉ báo hướng, không phải xác nhận hiệu quả).
- Rubric nhất quán: nếu có ≥ 2 người chấm, độ đồng thuận (vd Cohen's kappa) ở mức chấp nhận được.
