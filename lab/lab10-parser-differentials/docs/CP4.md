# CP4 — Differential fuzzing & hồi quy M3

**Mục tiêu:** biến việc phát hiện differential thành kiểm thử tự động, lặp lại được.

## Vì sao fuzzing thường bỏ sót

Fuzzing một-parser chỉ hỏi "input này có làm parser X crash/lỗi không". Parser
differential lại là **bất đồng ý nghĩa giữa hai parser trên input mà cả hai đều
chấp nhận** — không parser nào lỗi, nên fuzzing thường không thấy. **Differential
fuzzing** so sánh trực tiếp `P_A(x)` với `P_B(x)` và báo động khi khác nhau.

## Đối chứng key-set A/B (ground truth)

Với mỗi corpus item, so sánh key A thấy (Go) và key B thấy (Ruby):

| Input | A (Go) có `parent`? | B (Ruby) có `parent`? | Differential? |
|---|---|---|---|
| `benign`   | không | không | không |
| `explicit` | có | (A chặn trước) | không |
| `tagged`   | **không** | **có** | **CÓ** |
| `invalid`  | lỗi parse | — | — |

Chỉ `tagged` vi phạm bất biến `keys(A) ≡ keys(B)`.

## Hồi quy tự động (M3)

```bash
./script.sh regression
cat evidence/regression/summary.json
```

Harness `tests/regression.mjs`:

1. Dựng stack **insecure**, nộp `tagged` → phải `PARENT_APPLIED`; đọc
   `/debug/parse` của A → phải `hasParent=false` (A mù).
2. Dựng stack **secure**, nộp `tagged` → phải `DEFAULT_APPLIED` (differential đóng).
3. Ghi `evidence/regression/summary.json` với `differentialConfirmed`, `allPassed`.
4. Khôi phục stack insecure mặc định.

Guard tĩnh `tests/evidence-contract.test.mjs` chặn evidence bị hỏng/không khớp.

## Mở rộng (tùy chọn)

Thêm witness vào `corpus/` (ví dụ biến thể tag khác) rồi khẳng định `keys(A) ≡
keys(B)`; bất kỳ input nào phá đẳng thức là một differential mới cần điều tra.
