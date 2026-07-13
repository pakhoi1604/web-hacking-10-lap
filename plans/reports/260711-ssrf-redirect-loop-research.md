# Research Report: SSRF qua Redirect Loop

## Executive Summary

Chapter 5 uses Lab 03 source and `docs/Lab03/main.pdf` as the implementation record. SSRF theory is supported by CWE-918, OWASP SSRF Prevention, RFC 9110, AWS IMDS documentation, and two public papers: Mladenov et al. (CCS 2015) and Artemis (arXiv 2025).

The chapter does not claim that `SSRF qua Redirect Loop` is a formal academic taxonomy. It is a lab name for a concrete chain: initial-only URL validation, redirect following, undefined state transition, diagnostic body disclosure, network reachability, and mock credential impact.

## Methodology

- Date: 2026-07-11
- Implementation sources: `docs/Lab03/main.pdf`, `lab/lab03-redirect-loop/victim/`, `defense/`, Compose files, CP1--CP5.
- Public research: Mladenov et al. on endpoint-controlled SSRF in OpenID Connect; Artemis on source--sink and path-sensitive SSRF detection.
- Standards and practice: CWE-918, OWASP SSRF Prevention Cheat Sheet, RFC 9110, AWS EC2 IMDS documentation.

## Findings

### Lab Facts

- Victim listens on `127.0.0.1:5003`; `/auth/callback` accepts `return_url`.
- Only non-demo absolute URLs enter the server-side `curl` fetch path.
- Insecure mode validates only the initial URL, follows redirect-like 3xx responses, records full response bodies, and continues after an undefined redirect transition.
- `MAX_HOPS` defaults to 12. Status 305 is intentionally used to produce an undefined state in the lab, not presented as a universal redirect behavior.
- Secure mode validates every hop, allowlists standard redirect statuses, minimizes client diagnostics, and removes the victim from `cloud_internal`.

### Theory-to-Lab Boundary

- CWE-918 supports the SSRF primitive, not the precise 305 state machine.
- RFC 9110 supports status semantics and 305 deprecation.
- OWASP supports disabling unnecessary redirect following and combining application policy with network controls.
- Mladenov et al. supports the general risk of endpoints influenced by outside input; it does not analyze this lab.
- Artemis supports source--sink/path analysis as a review method; it does not validate a Node.js exploit.

## References

- MITRE CWE-918: https://cwe.mitre.org/data/definitions/918.html
- OWASP SSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- RFC 9110: https://www.rfc-editor.org/rfc/rfc9110.html
- AWS EC2 IMDS: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html
- Mladenov, Mainka, Schwenk: https://arxiv.org/abs/1508.04324
- Ji et al., Artemis: https://arxiv.org/abs/2502.21026

## Unresolved Questions

- The lab does not evaluate DNS rebinding, alternate URL encodings, proxy behavior, or IMDSv2 token flow.
- The secure IP policy is lab-specific and requires topology-specific review before production use.
