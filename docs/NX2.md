Đề tài tuyên bố đóng góp số 1 là "bộ artifact thực hành", nhưng 30% số lab (L5, L9, L10) ở M0 — không có evidence run.
Không lab nào đạt M3 (regression tự động + môi trường pin đầy đủ). Toàn bộ báo cáo thầy  không thấy có ảnh chụp lab thật nào, không có transcript HTTP thực tế, không có confusion matrix cho lab timing (L8), không có screenshot browser history (L6). Bảng A.1/A.2 (Phụ lục tái lập) chủ yếu ghi "cần công bố", "chưa có evidence".
=> báo cáo mang tính "design document" hơn là "artifact package" => Hội đồng or thầy phản biện có thể hỏi : đóng góp "sản phẩm thực nghiệm" đo bằng gì?

Không có đánh giá sư phạm thực tế như :
- Không pilot với sinh viên.
- Không pre-test/post-test.
- Không có Lab Guide mẫu chi tiết trong phụ lục để hội đồng đọc.
RQ4 được "cứu" bằng cách giới hạn đề tài, nhưng đây là né tránh vấn đề. Tuyên bố "phù hợp học phần An Ninh Mạng Máy Tính" (Mục 1.4) hoàn toàn chưa có bằng chứng !

Không có:
- Docker Compose file mẫu đầy đủ nào trong phụ lục.
- Full source victim code cho ít nhất một lab.
- Script test tự động hoàn chỉnh.
Đẩy toàn bộ vào lab/lab*/guide.md mà lại không đính kèm hoặc dẫn link ?

đề tài mang tính thực nghiệm/methodology, mà thiếu phần thảo luận:
- Internal validity: hiệu chuẩn timing L8 có bias nào không? Có sai lầm loại I/II ở mức bao nhiêu?
- External validity: kết quả từ profile Chromium X có tổng quát sang Y không?
- Construct validity: "oracle phân biệt được" có thực sự đo được năng lực học tập không?
Chương 2 chỉ xét 7 nền tảng đào tạo phổ thông. Bỏ qua:
- Các bộ lab học thuật đã công bố (SecGen, WebSecEducation datasets, ISEAGE testbed).
- Các workshop paper về secure coding education tại conference (CCS Education Workshop, ACE conferences).

Cần cải tiến : 
1. Nâng bằng chứng cho ít nhất 5 lab lên M3, ưu tiên L1, L2, L3, L4, L7
2. Cân nhắc thêm Phụ lục B — Bằng chứng chạy tối thiểu :
- Với 3 lab đại diện: L1 (Core), L6 (Extension-browser), L8 (Extension-browser-timing).
- Cho mỗi lab: raw HTTP transcript insecure/secure, screenshot browser (với L6/L8), plot phân phối timing + confusion matrix (L8).
Đây là bằng chứng cụ thể để  hội đồng, thầy phản biện đọc được ngay trong báo cáo.

3. Thêm Phụ lục C — Lab Guide mẫu cho một lab đầy đủ (5–8 trang), gồm:
- Learning objectives cụ thể theo Bloom.
- Prerequisites (kiến thức + môi trường).
- Bước thao tác chi tiết (10–15 bước).
- Questions for discussion (Q1–Q5).
- Extension exercises.
- Grading rubric mẫu.
