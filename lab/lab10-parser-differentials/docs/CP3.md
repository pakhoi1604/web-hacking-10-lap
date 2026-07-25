# CP3 — Bản vá: parse một lần, truyền DTO đã kiểm tra

**Mục tiêu:** đóng differential ở **nguyên nhân gốc**, không phải che triệu chứng.

```bash
cd lab/lab10-parser-differentials
./script.sh cp3      # overlay secure: swap sang defense/, nộp lại tagged.yaml
```

Kỳ vọng: `tagged.yaml` giờ trả `DEFAULT_APPLIED / default` (trước đó là
`PARENT_APPLIED / import-demo`).

## Vì sao vá được

Bản vá (`defense/`) áp dụng **single source of truth**:

1. `defense/validator-a` (Go) parse YAML **một lần**, ra quyết định policy, rồi
   sinh một **DTO JSON schema cố định** chỉ gồm field đã kiểm tra (`name`,
   `settings`). Nó **không** forward raw bytes.
2. `defense/executor-b` (Ruby) chỉ nhận **DTO JSON** (`/apply-dto`) — **không còn
   Psych/YAML trong request path**. B không thể tự giải mã `!binary` nữa.

Vì B không reparse, quan hệ "validate bằng biểu diễn A / execute bằng biểu diễn B"
biến mất: chỉ còn một biểu diễn, do đúng thành phần đã ra quyết định bảo mật tạo
ra. Key `cGFyZW50` (mà A thấy) cũng bị DTO allowlist loại bỏ.

## Đối chứng nhanh

| Input | insecure | secure |
|---|---|---|
| `tagged`   | PARENT_APPLIED | **DEFAULT_APPLIED** |
| `benign`   | DEFAULT_APPLIED | DEFAULT_APPLIED (giữ nguyên) |
| `explicit` | POLICY_DENIED | POLICY_DENIED |

Baseline (`benign`, `explicit`) không đổi → bản vá không phá chức năng. Xem
`docs/defense.md` để phân biệt vá gốc và che triệu chứng.

Quay lại lab lỗ hổng: `./script.sh down && ./script.sh up`.
