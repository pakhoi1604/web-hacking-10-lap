# Unicode Normalization Research Report

---
date: 2026-07-10
scope: Lab04 thesis chapter
status: completed
---

## Summary

Created Chapter 6 for `UNICODE NORMALIZATION` based on Lab04 implementation and standards-backed research.

## Findings

| Topic | Evidence |
|---|---|
| Unicode normalization | Unicode UAX #15 defines canonical/compatibility equivalence and NFC/NFD/NFKC/NFKD. |
| Unicode security | Unicode UTS #39 covers confusables and mixed-script detection; normalization alone is not enough. |
| URL parsing | WHATWG URL defines percent-decoding behavior; Lab04 route bug depends on proxy/app representation mismatch. |
| IRI | RFC 3987 explains internationalized resource identifiers and UCS characters in identifiers. |
| Username/password policy | RFC 8264/8265 support field-specific handling of internationalized strings. |
| Lab04 implementation | Source confirms raw/canonical account maps, insecure ACL/lookup split, fullwidth slash route mismatch, and secure remediation. |

## Recommendations

Keep the chapter careful about scope:

- Treat `Unicode Normalization` as the lab name, not as a claim that normalization is inherently vulnerable.
- State that the vulnerability is representation mismatch: validate/check in one form, lookup/dispatch in another.
- Preserve legitimate Unicode support in defense discussion; do not recommend blanket non-ASCII rejection.

## Sources

- Unicode Standard Annex #15: https://www.unicode.org/reports/tr15/
- Unicode Technical Standard #39: https://www.unicode.org/reports/tr39/
- WHATWG URL Standard: https://url.spec.whatwg.org/
- RFC 3987: https://www.rfc-editor.org/rfc/rfc3987.html
- RFC 8264: https://www.rfc-editor.org/rfc/rfc8264.html
- RFC 8265: https://www.rfc-editor.org/rfc/rfc8265.html
