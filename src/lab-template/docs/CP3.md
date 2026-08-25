# CP3 — Phân tích nguyên nhân gốc

## Mục tiêu

Giải thích chuỗi nhân quả bằng ground truth và đối chứng âm, sau đó xác định nơi
cần khôi phục invariant.

## Nhiệm vụ

1. Tương quan attacker evidence với log, trace, PCAP, marker hoặc state nội bộ.
2. Chạy negative control để loại trừ cache, timing, retry hoặc tín hiệu nền.
3. So sánh vá nguyên nhân gốc với rate limit, che lỗi hoặc giảm quyền.
4. Mô tả defense adapter mà không đổi hợp đồng chức năng hợp lệ.

## Bằng chứng nộp

- Bảng oracle ↔ ground truth tách hai cột.
- Diff mã/cấu hình và invariant được khôi phục.
- Giới hạn profile; không tổng quát ra production chưa kiểm thử.
