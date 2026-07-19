---
date: 2026-07-14
scope: public-source validation for thesis Chapter 9
---

# XS-Leak redirect validation

## Summary

The chapter is evidence-based design guidance, not a claim that any local draft implementation exploits a browser. No files under `lab/lab08-xss-leak-redireacts` were inspected or used after the requested boundary.

## Validated findings

- XS-Leaks are cross-site inference side channels, distinct from XSS.
- COSI models state-dependent URLs plus an XS-Leak; SOP blocks direct reads but does not remove every observable side effect.
- Origin is scheme/host/port; Fetch Metadata distinguishes same-site from cross-site.
- `SameSite=Lax` permits safe top-level cross-site navigation, not `fetch()` or subresource loads.
- HTTP/2 permits connection reuse across authorities only under stated authority and certificate conditions; any connection-pool oracle is topology and browser dependent.
- `.test` is reserved for private-network testing; positive answers require explicit private DNS configuration.
- Fetch Metadata and CORP are supporting controls, while collapsing a secret-dependent redirect target addresses the design root cause.

## Sources

- XS-Leaks Wiki: Introduction; Connection Pool.
- Sudhodanan, Khodayari, Caballero, NDSS 2020 COSI paper.
- RFC 6761; RFC 9113.
- MDN: Same-origin policy; Set-Cookie; CORP.
- web.dev: Fetch Metadata.

## Unresolved questions

- Which browser-version-pinned oracle, if any, passes the stated CP2 acceptance gate.
- Whether a future lab chooses CSP, connection-pool, or another browser-exposed surface.

## Next steps

Run an independent, version-pinned experiment only after the lab implementation is finalized; record raw rows and retain failed measurements.
