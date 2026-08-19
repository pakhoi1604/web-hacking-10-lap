# Phòng thủ — vá nguyên nhân gốc vs che triệu chứng

Phân loại các biện pháp cho parser differential (theo taxonomy chương luận văn).

| Biện pháp | Đánh giá | Có trong lab? |
|---|---|---|
| **Parse một lần, truyền DTO đã validate** | **Vá gốc** — loại bỏ quan hệ validate-A/execute-B trên raw input | ✅ `defense/` |
| Bỏ raw forwarding, giữ chức năng baseline | Vá gốc trong phạm vi lab | ✅ `defense/` |
| Cùng một parser, cùng config, có contract test | Giảm mạnh rủi ro; vẫn cần hồi quy khi nâng version | (khuyến nghị) |
| Strict schema, reject ambiguous constructs | Giảm bề mặt tấn công | một phần (DTO allowlist) |
| Chặn riêng chuỗi `!binary` | **Vá hẹp theo payload** — không chứng minh A≡B trên input khác | ❌ (cố ý không dùng) |
| Ẩn log / đổi status / đồng nhất response | **Chỉ che oracle**, không sửa lỗi | ❌ |
| Chạy executor quyền thấp | Giảm tác động nếu còn bypass khác | (executor chạy non-root) |

## Bản vá của lab (`defense/`)

**Single source of truth.** `defense/validator-a` (Go) parse YAML **một lần**, ra
quyết định policy, rồi sinh **DTO JSON** chỉ gồm field đã kiểm tra (`name`,
`settings`). `defense/executor-b` (Ruby) chỉ nhận DTO JSON — **không có Psych/YAML
trong request path**. Vì không tái phân tích, `!binary` không thể được giải mã
lại thành `parent` ở downstream.

Điểm mấu chốt: chuyển YAML sang JSON **không** tự động an toàn nếu downstream vẫn
giữ một bản raw YAML khác để xử lý song song. An toàn đến từ việc **chỉ có một
biểu diễn**, do đúng thành phần đã ra quyết định bảo mật tạo ra và truyền đi.

## Vì sao KHÔNG chỉ chặn `!binary`

Payload `!binary` chỉ là **một** witness cho bất biến `parent ∉ keys(A) ∧ parent
∈ keys(B)`. Chặn đúng chuỗi đó không chứng minh rằng mọi input được A cho phép sẽ
mang cùng ý nghĩa tại B — một tag/edge-case khác vẫn có thể tạo differential mới.
Vì thế lab cố ý **không** vá bằng blocklist tag; `differential-oracle`/hồi quy còn
lại để bắt hồi quy khi nâng phiên bản thư viện.

## Bài học kiến trúc

Parser là một phần của trust boundary. Một validation rule không thể đánh giá độc
lập với cách dữ liệu được **xây dựng** và **dùng** downstream. Khi review: truy
dấu cả chuỗi byte lẫn chuỗi biểu diễn — input nào parse ở đâu, security decision
dùng AST nào, và sink cuối cùng dùng chính AST đó hay một lần parse khác.
