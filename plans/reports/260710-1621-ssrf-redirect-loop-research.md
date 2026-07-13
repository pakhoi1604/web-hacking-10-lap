# Research Report: SSRF Qua Redirect Loop

Timestamp: 2026-07-10 16:21 Asia/Ho_Chi_Minh

## Summary

Không tìm thấy nguồn học thuật/chính thống công khai đúng nguyên văn nhãn `Novel SSRF Technique Involving HTTP Redirect Loops`. Chapter 5 dùng nhãn này như tên lab/kỹ thuật của đề tài, rồi neo cơ chế vào nguồn chuẩn:

- OWASP SSRF Prevention Cheat Sheet.
- CWE-918.
- AWS EC2 IMDS / IMDSv2 documentation.
- RFC 9110 HTTP Semantics.
- Paper về malicious endpoints trong OpenID Connect có SSRF.
- Paper Artemis về phát hiện SSRF bằng taint analysis.

## Findings

- SSRF xảy ra khi server fetch URL hoặc endpoint do attacker điều khiển.
- Redirect có thể bypass validation nếu chỉ kiểm tra URL ban đầu.
- OWASP khuyến nghị disable redirect following hoặc validate lại từng hop.
- IMDS là target cloud quan trọng; IMDSv2 giảm rủi ro SSRF bằng token session.
- Lab03 thêm một cơ chế riêng: status 305 tạo diagnostic state, diagnostic chain trả body upstream.
- Defense đúng phải gồm application policy và network egress control.

## Sources

| Source | Use |
|---|---|
| OWASP Server Side Request Forgery Prevention Cheat Sheet | SSRF model, allowlist, disable redirects, app/network defense |
| MITRE CWE-918 | SSRF definition |
| AWS EC2 IMDS documentation | IMDSv2 and metadata access |
| RFC 9110 | HTTP redirect semantics |
| Mladenov, Mainka, Schwenk 2015 | Endpoint-controlled SSRF in OIDC discovery/dynamic registration |
| Ji et al. 2025 Artemis | Modern SSRF detection framing |

## Output

- Added `docs/thesis/content/chuong5.tex`.
- Updated `docs/thesis/main.tex`.
- Added bibliography entries in `docs/thesis/references/REF.bib`.

## Unresolved Questions

- Exact public origin of the user-provided title was not found.
- Final PDF page count should be verified after build.
