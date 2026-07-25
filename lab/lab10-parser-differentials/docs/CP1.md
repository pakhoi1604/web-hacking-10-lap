# CP1 — Quan sát parser differential (ground truth)

**Mục tiêu (M1):** tự tay thấy hai parser diễn giải cùng một input khác nhau.

Ground-truth endpoint `/debug/parse` chỉ bật khi `GROUND_TRUTH=1` và **không** phải
oracle của attacker — nó chỉ dùng để dạy/kiểm chứng.

```bash
cd lab/lab10-parser-differentials
./script.sh cp1     # dựng stack với GROUND_TRUTH=1
```

## A (Go yaml.v3) — validator mù

```bash
curl -s -X POST http://127.0.0.1:5010/debug/parse \
  --data-binary @corpus/tagged.yaml | jq
```

Kỳ vọng:

```json
{ "parser": "go-yaml.v3", "keys": ["cGFyZW50", "name"], "hasParent": false }
```

→ Go giữ nguyên local tag `!binary`, key vẫn là base64 `cGFyZW50`, **không có** `parent`.

## B (Ruby Psych) — executor thấy `parent`

`executor-b` chỉ nằm trong mạng nội bộ. Gọi `/debug/parse` của B qua một container
one-off trên đúng network:

```bash
docker run --rm --network lab10-parser-differentials_lab10_internal \
  -v "$PWD/corpus:/c:ro" ruby:3.3-slim ruby -e '
    require "net/http"
    b=File.read("/c/tagged.yaml")
    puts Net::HTTP.start("executor-b",9090){|h| h.post("/debug/parse", b)}.body'
```

Kỳ vọng: `"hasParent": true`, `keys` chứa `"parent"`.

## Kết luận

Cùng `tagged.yaml`: `parent ∉ keys(A)` nhưng `parent ∈ keys(B)`. Đây là **bất
biến** của lỗ hổng. So sánh thêm với `benign.yaml` (cả hai đều không có `parent`)
và `explicit.yaml` (cả hai đều thấy `parent`) để thấy chỉ `tagged` tạo khác biệt.
