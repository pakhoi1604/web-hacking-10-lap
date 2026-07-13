# Research Report: ORM Leaking More Than You Joined For

Timestamp: 2026-07-10 15:59 Asia/Ho_Chi_Minh

## Summary

No authoritative academic source found for the exact phrase `ORM Leaking More Than You Joined For`. Treat it as the project/lab label, not a standardized vulnerability class.

The thesis chapter is grounded in adjacent evidence:

- ORM abstraction in database-backed web apps.
- Mass assignment / automatic binding in REST APIs.
- Query/search oracles and timing side channels.
- OWASP API property-level authorization and injection guidance.
- Django official lookup documentation for `__` relation traversal.

## Sources Used

| Topic | Source |
|---|---|
| ORM usage in web apps | Yan, Cheung, Lu, `Database-Backed Web Applications in the Wild`, arXiv 2016 |
| Mass assignment testing | Corradini, Pasqua, Ceccato, `Automated Black-box Testing of Mass Assignment Vulnerabilities in RESTful APIs`, arXiv 2023 |
| Mass assignment mining | Mazidi, Corradini, Ghafari, `Mining REST APIs for Potential Mass Assignment Vulnerabilities`, arXiv 2024 |
| Search oracle | Gelernter, Herzberg, `Cross-Site Search Attacks`, CCS 2015 |
| Web timing | Bortz, Boneh, `Exposing Private Information by Timing Web Applications`, WWW 2007 |
| Web privacy timing | Felten, Schneider, `Timing Attacks on Web Privacy`, CCS 2000 |
| API property authorization | OWASP API Security Top 10 2023 |
| Injection / allowlist | OWASP Top 10 2021 and SQL Injection Prevention Cheat Sheet |
| Django lookup syntax | Django QuerySet API documentation |

## Key Findings

- The Lab02 bug is not classical SQL injection. The query remains ORM-valid; the authorization boundary is wrong.
- The vulnerable primitive is `query-shape control`: user input controls field path and lookup operator.
- Response schema is not enough. If a field can be used as predicate, the attacker can learn it through hit/miss.
- The closest published vulnerability family is mass assignment, but Lab02 is read/filter-side rather than write-side.
- Search endpoint research supports modeling the attack as oracle leakage.
- Timing research supports the `search-timing` teaching endpoint, but the 0.5s delay is intentionally lab-created.

## Implementation Decisions

- Added thesis content as `docs/thesis/content/chuong4.tex` because current thesis is LaTeX.
- Updated `docs/thesis/main.tex` to include chapter 4.
- Added BibTeX entries to `docs/thesis/references/REF.bib`.

## Unresolved Questions

- No public source was found for the exact title phrase.
- Need runtime measurements if the final thesis must include empirical latency distributions.
- Need page-count verification from compiled PDF after LaTeX build.
