# Research Report: SSRF Redirect Semantics Review

Timestamp: 2026-07-11 (Asia/Ho_Chi_Minh)

## Summary

Validated the requested Chapter 5 wording changes. In Lab 03, Node.js manages redirect hops: it resolves `Location` then invokes `curlOnce` again. `curl` is not configured to auto-follow.

## Findings

- RFC 9110 defines redirect/status semantics; it does not prescribe SSRF defenses.
- OWASP recommends application- and network-layer SSRF defenses and specifically advises disabling client redirect following to prevent input-validation bypass.
- AWS documents IMDSv2's token-based metadata requests. Treating it as an additional control is a chapter inference, not an AWS architectural conclusion.
- Mladenov et al. supports the malicious-endpoint/second-order SSRF mechanism. The chapter avoids claiming a publication status from the arXiv landing page alone.
- Searchlight describes a production case with roughly 30 redirects and leakage beginning around status 305. Lab 03 deliberately differs: `MAX_HOPS=12`, a deterministic transition table, and IMDS mock.

## Sources

- [OWASP SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)
- [AWS: Configure the Instance Metadata Service](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html)
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
- [Mladenov, Mainka, Schwenk: OpenID Connect second-order vulnerabilities](https://arxiv.org/abs/1508.04324)
- [Searchlight Cyber: Novel SSRF Technique Involving HTTP Redirect Loops](https://slcyber.io/research-center/novel-ssrf-technique-involving-http-redirect-loops/)

## Next Steps

- Compile the thesis after applying the revised wording.

## Unresolved Questions

- None for the scoped documentation update.
