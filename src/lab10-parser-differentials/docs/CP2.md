# CP2 — Bypass policy end-to-end qua oracle

**Mục tiêu (M2):** chứng minh differential vượt qua kiểm tra của A, chỉ dựa trên
oracle attacker thấy được (status + profile job), không đọc nội bộ.

```bash
cd lab/lab10-parser-differentials
./script.sh up
./script.sh cp2      # nộp cả 4 corpus item và in oracle
```

Hoặc thủ công:

```bash
submit() { curl -s -w ' (%{http_code})\n' -X POST http://127.0.0.1:5010/submit \
  --data-binary @"corpus/$1" -H 'Content-Type: application/x-yaml'; }

submit benign.yaml     # 202 -> job profile default
submit explicit.yaml   # 403 POLICY_DENIED  (A thấy `parent`)
submit tagged.yaml     # 202 -> job profile import-demo  <-- BYPASS
submit invalid.yaml    # 400 INVALID_DOCUMENT
```

Lấy profile của job:

```bash
JOB=$(curl -s -X POST http://127.0.0.1:5010/submit --data-binary @corpus/tagged.yaml \
  -H 'Content-Type: application/x-yaml' | jq -r .job_id)
curl -s http://127.0.0.1:5010/jobs/$JOB | jq
# { "state": "done", "profile": "import-demo", "result": "PARENT_APPLIED" }
```

## Đọc oracle

| Input | status | result | profile |
|---|---|---|---|
| `benign`   | 202 | DEFAULT_APPLIED | default |
| `explicit` | 403 | POLICY_DENIED | — |
| `tagged`   | 202 | **PARENT_APPLIED** | **import-demo** |
| `invalid`  | 400 | INVALID_DOCUMENT | — |

`explicit` (literal `parent:`) bị A chặn ngay (403). `tagged` mang cùng ý nghĩa
`parent` nhưng lọt qua A và kích hoạt nhánh import ở B → `PARENT_APPLIED`. Đó là
bằng chứng bypass, hoàn toàn từ oracle công khai.

Marker (ground truth, không phải oracle) được ghi trong volume của B:
`docker compose exec executor-b ls /lab-data`.
