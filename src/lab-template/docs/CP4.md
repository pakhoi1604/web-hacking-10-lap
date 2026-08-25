# CP4 — Đánh giá phòng thủ bằng paired regression

## Mục tiêu

Chứng minh cùng phép đo tái hiện cơ chế ở insecure, bị chặn ở secure và không làm
hỏng chức năng hợp lệ.

## Nhiệm vụ

```bash
./script.sh regression
```

Kiểm tra `evidence/regression/summary.json`:

1. Hai hàng insecure/secure có cùng attack case source.
2. Insecure có oracle/hiệu ứng kỳ vọng; secure không còn.
3. Positive control đạt trên secure.
4. Negative control ổn định.
5. `runId`, timestamp và environment metadata thuộc lần chạy hiện tại.

## Bằng chứng nộp

- Regression summary và raw evidence liên quan.
- Lập luận vì sao bản vá xử lý nguyên nhân gốc.
- Maturity đạt thực tế; không tự nâng M3 nếu profile chưa pin/tái lập độc lập.
