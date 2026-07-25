# Lab10 — Parser Differentials: When Interpretation Becomes a Vulnerability

## Sử dụng có đạo đức (đọc trước)

- Chỉ chạy lab trên máy cục bộ hoặc trong mạng Docker riêng.
- Không expose bất kỳ service nào ra Internet.
- Không áp dụng kỹ thuật này lên hệ thống bên ngoài khi chưa có cho phép bằng văn bản.
- Toàn bộ dữ liệu là tài liệu học tập cục bộ; mục tiêu là hiểu cơ chế và cách phòng thủ.

## Bối cảnh

**Parser differential** xảy ra khi hai thành phần cùng nhận một chuỗi byte nhưng
tạo ra biểu diễn dữ liệu khác nhau. Bản thân khác biệt chưa phải lỗ hổng; nó trở
thành lỗ hổng khi **quyết định bảo mật tính trên biểu diễn A** còn **hành vi nhạy
cảm chạy trên biểu diễn B**:

```
V(P_A(x)) = allow   ∧   E(P_B(x)) = sensitive_action
```

Lab tái dựng đúng cơ chế của ca **GitLab Devfile** (Ruby kiểm tra, Go xử lý, YAML
`!binary`), là một *tái dựng bảo toàn cơ chế* — dừng ở primitive bypass, không đi
tới file-write như chuỗi thật.

> **Định hướng vai A/B (quan trọng):** spike tái lập (xem `reproducibility.md`)
> cho thấy hướng thesis "A=Ruby mù / B=Go bắt" **không** tái hiện được trên phiên
> bản hiện tại (chuỗi `parent` thuần ASCII bị mọi idiom Ruby bắt). Differential
> sạch, ổn định là **chiều ngược**: dùng ở đây với **A = Go `yaml.v3` (mù)** và
> **B = Ruby `Psych` (giải mã)**. Vẫn là Ruby+Go+YAML+`!binary` như GitLab, chỉ
> khác phía nào đứng validate.

## Cơ chế

Witness `corpus/tagged.yaml` dùng key gắn tag **`!binary` một-bang** (local tag),
base64 = `cGFyZW50` (giải mã ra `parent`):

```yaml
? !binary "cGFyZW50"
: import-demo
name: ws-demo
```

- **Validator A (Go `yaml.v3`)** không giải mã local tag `!binary` → key vẫn là
  `cGFyZW50` → A **không thấy** `parent` → policy "cấm `parent`" **cho qua**. A
  chuyển tiếp **nguyên chuỗi byte** xuống B (anti-pattern trung tâm của lab).
- **Executor B (Ruby `Psych`)** giải mã `!binary` → key thành `parent` → B nạp
  profile từ registry nội bộ (`import-demo`) và ghi marker.

Bất biến (không phải payload cụ thể) mới là lỗ hổng:
`parent ∉ keys(P_A(x)) ∧ parent ∈ keys(P_B(x))`.

## Topology

| Vai trò | Service | Ngôn ngữ/parser | Mạng | Cổng |
|---|---|---|---|---|
| Validator A (gateway/policy) | `validator-a` | Go `yaml.v3` | `lab10_public` + `lab10_internal` | `127.0.0.1:5010` → 8080 |
| Executor B (thực thi) | `executor-b` | Ruby `Psych` | `lab10_internal` (internal, no egress) | 9090 (chỉ nội bộ) |
| Mock registry | fixture `infra/registry/` | JSON | mount `:ro` vào B | — |

`executor-b` + registry chỉ nằm trong mạng `internal: true` (không có Internet).
`validator-a` bắc cầu ra host cho harness qua cổng loopback.

## Oracle (chỉ quan sát từ phía attacker)

Attacker chỉ thấy HTTP status của `POST /submit` và profile công khai của job qua
`GET /jobs/{id}` — không đọc log nội bộ, không đọc AST, không đọc marker.

| Kết quả | Ý nghĩa | Bằng chứng attacker thấy |
|---|---|---|
| `POLICY_DENIED` | A thấy trường bị cấm | HTTP 403 |
| `DEFAULT_APPLIED` | A cho qua, B không import parent | 202; job profile `default` |
| `PARENT_APPLIED` | A cho qua, B nhận ra parent | 202; job profile `import-demo` |
| `INVALID_DOCUMENT` | A không parse được | HTTP 400 |

Khác biệt `DEFAULT_APPLIED` ↔ `PARENT_APPLIED` chính là oracle của differential.

## Mission (checkpoint)

- **CP1 — quan sát differential:** dùng ground-truth `/debug/parse` để thấy A giữ
  key `cGFyZW50` (không có `parent`) còn B dựng key `parent`. Xem `docs/CP1.md`.
- **CP2 — bypass end-to-end:** nộp từng corpus item, đọc oracle; `tagged` →
  `PARENT_APPLIED` vượt qua policy. Xem `docs/CP2.md`.
- **CP3 — bản vá:** chạy overlay secure (`defense/`, parse-once → DTO); cùng
  `tagged` giờ chỉ còn `DEFAULT_APPLIED`. Xem `docs/CP3.md`.
- **CP4 — differential fuzzing:** đối chứng key-set A/B trên toàn corpus, gắn với
  hồi quy M3. Xem `docs/CP4.md`.

Độ chín bằng chứng: lab đạt **M3** (hồi quy tự động + môi trường pin). Một lệnh:
`./script.sh regression` → `evidence/regression/summary.json`. Xem
`reproducibility.md` và mục "Evidence maturity (M0–M3)" trong
[`/docs/glossary.md`](../../docs/glossary.md).

## Cách chạy nhanh

```bash
cd lab/lab10-parser-differentials
./script.sh up            # dựng stack insecure; validator-a tại 127.0.0.1:5010
./script.sh cp2           # nộp cả 4 corpus item, xem oracle
./script.sh cp3           # bản vá: tagged giờ DEFAULT_APPLIED
./script.sh regression    # M3: đối chứng insecure/secure + evidence
./script.sh test          # contract test tĩnh + guard evidence
```

Yêu cầu tài nguyên & cách dừng: xem [`/docs/setup-lab-env.md`](../../docs/setup-lab-env.md).

## Câu hỏi thảo luận

Bám theo `docs/thesis/context/review-questions/chuong9-parser-differentials.tex`:
vì sao "A khác B" chưa đủ thành lỗ hổng; đâu là *security decision* và nó dựa trên
biểu diễn nào; vì sao forward raw body sau khi A đã kiểm tra là anti-pattern;
"single source of truth" cho parsing nghĩa là gì; vì sao fuzzing thường bỏ sót
differential còn differential fuzzing thì không.

## Tham chiếu

- OffensiveCon 2025 — joernchen, *Parser Differentials* (YAML case study).
- PortSwigger, *Top 10 web hacking techniques of 2025* (#10; không có report kèm).
- GitLab Devfile parser differential (Ruby Psych ↔ Go `yaml.v3`, `!binary`).
- YAML 1.2.2 spec — mapping key uniqueness, tag resolution.
