# Reproducibility — Lab10 Parser Differentials

## Môi trường đã pin

| Thành phần | Phiên bản | Digest / khóa |
|---|---|---|
| Validator A base | `golang:1.23-bookworm` | `sha256:167053a2bb901972bf2c1611f8f52c44d5fe7e762e5cab213708d82c421614db` |
| Validator A runtime | `gcr.io/distroless/static-debian12:nonroot` | `sha256:f5b485ea962d9bd1186b2f6b3a061191539b905b82ec395de78cbfae51f20e35` |
| Executor B base | `ruby:3.3-slim` | `sha256:005ed5a2d39180f571c1a6041513803651b68269ee1e735ae7f2f29d983f87b0` |
| Go YAML lib | `gopkg.in/yaml.v3 v3.0.1` | `go.sum` (victim/validator-a/) |
| Ruby YAML | Psych 5.1.2 (Ruby 3.3.12, mặc định) | — |
| Web stack (B) | Sinatra 4.2.1, puma 6.6.1, rack 3.2.6 | `Gemfile.lock` |

Ghi lại digest thực tế: `docker image inspect <img> --format '{{index .RepoDigests 0}}'`.

## Witness đã chốt (spike thực nghiệm)

`corpus/tagged.yaml` dùng key gắn tag **`!binary` một-bang** (local tag), base64 =
`cGFyZW50` (giải mã ra `parent`):

```yaml
? !binary "cGFyZW50"
: import-demo
```

Kết quả spike trên đúng cặp phiên bản trên (10 witness ứng viên):

- **Go `yaml.v3`** KHÔNG giải mã local tag `!binary` → key giữ nguyên `cGFyZW50`
  → Validator A **không thấy** `parent`.
- **Ruby `Psych`** GIẢI MÃ `!binary` → key thành `parent` → Executor B thấy `parent`.
- `!!binary` (hai-bang, tag chuẩn) bị **cả hai** parser giải mã → không tạo differential.
- `parent` thuần ASCII bị **mọi** idiom Ruby bắt (`==`, `key?`, `[]`,
  `deep_symbolize_keys`, JSON round-trip) → hướng thesis (A=Ruby mù) không tái
  hiện được; lab hoán vai A=Go / B=Ruby (xem `../../plans/.../plan.md`, Validation Session 2).

## Chạy lại đối chứng (M3)

```bash
cd lab/lab10-parser-differentials
./script.sh regression        # dựng insecure + secure, ghi evidence/regression/summary.json
```

Kỳ vọng: `insecure.tagged=PARENT_APPLIED`, `secure.tagged=DEFAULT_APPLIED`,
`validatorParse.hasParent=false`, `differentialConfirmed=true`, `allPassed=true`.
Guard tĩnh: `./script.sh test` (`tests/evidence-contract.test.mjs`). Regression cần
Docker; các contract test tĩnh chạy không cần Docker.

## Ghi chú

- Nếu nâng phiên bản `yaml.v3` hoặc Ruby/Psych, chạy lại spike: một bản vá thư
  viện có thể làm Go bắt đầu (hoặc ngừng) giải mã `!binary`, đổi witness.
- Marker sink chỉ ghi trong volume `lab10-marker` (`/lab-data`); không đụng host FS.
