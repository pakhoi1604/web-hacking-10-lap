## Ethical Use

- Run this lab only on localhost or in a private Docker network.
- Do not expose any service from this lab to the public Internet.
- Do not test these techniques on external systems without explicit written authorization.
- Treat all training data as local class material and focus on understanding and remediation.

# Lab06 - Cross-Site ETag Length Leak

## Scenario

MangaVault is a private reading workspace. A signed-in training user can search saved private notes and switch the search view between Compact and Detailed.

Services:

- Victim app: `http://localhost:5006`
- Attacker harness: `http://localhost:5106`

The victim app is intentionally presented as a normal private web application. It does not display cache headers, challenge labels, answer mappings, or lab mode in the UI.

## Mission

Show the lifecycle of a cross-site ETag length leak:

- CP1: use DevTools or Burp to calibrate private search metadata on known values.
- CP2: use attacker-origin browser measurements to infer one bounded next-character property after `FLAG{`.
- CP3: enable secure mode and prove that private validators are removed while public asset caching still works.

CP1 metadata is reconnaissance evidence, not final exploit proof. CP2 final proof must come from repeated attacker-origin browser measurements. CP3 proves the same private routes no longer expose private-state-dependent validators.

## MangaVault Walkthrough

Use the victim app like a normal product:

1. Open `http://localhost:5006`.
2. Open Private Notes and Settings.
3. Search private notes with Compact and Detailed view modes.
4. Use DevTools or Burp for CP1 metadata observation.
5. Use the attacker harness only for CP2 browser-observable evidence.

## Allowed Tools

- Browser DevTools Network tab.
- Burp Suite or OWASP ZAP as a local proxy.
- The attacker harness at `http://localhost:5106`.
- Local checkpoint scripts after you complete a run.

Do not use direct victim response body/header reads as final CP2 proof.

## Hints

- CP1: compare `/me/notes/search?q=release&view=detailed` with `/me/notes/search?q=no-such-volume&view=detailed`.
- CP1: watch response size, ETag bucket, `If-None-Match`, `Cache-Control`, and status code in DevTools or Burp.
- CP2: start from the public training prefix `FLAG{`.
- CP2: test only the small candidate set provided by the checkpoint.
- CP2: record raw browser history rows for each candidate route; the boundary comes from request size plus the one-byte validator difference.
- CP2: infer one next-character property from repeated raw rows; do not submit a full value.
- CP3: run secure mode and confirm private pages use `Cache-Control: no-store` with no private ETags.

## Evidence

Collect:

- CP1 metadata notes for the known detailed search hit and miss.
- CP2 raw attacker-origin history rows for the bounded candidate set.
- One bounded inference about the next character after `FLAG{`.
- CP3 secure-mode evidence that private metadata no longer leaks and public asset caching still works.

## Submission

Submit:

- CP1 reconnaissance notes from DevTools or Burp.
- CP2 raw browser measurement rows for the candidate routes.
- A bounded inference such as: `the hidden private note appears to have next character <candidate> after FLAG{`.
- A short statement that the attacker page did not read the victim response body, headers, status, ETag, or Content-Length.
- CP3 remediation evidence from secure mode and regression tests.
- A short discussion of why `no-store` and removing private validators break the comparison.

## Troubleshooting

- If the victim page does not load, confirm Docker is running and the proxy exposes `localhost:5006`.
- If the attacker page does not load, confirm the proxy exposes `localhost:5106`.
- If browser measurement values are noisy, rerun the observation and explain the raw rows you used.
- If secure mode still emits private ETags, rebuild with the secure compose overlay and rerun the regression tests.

## References

- RFC 9110 HTTP Semantics: `https://www.rfc-editor.org/rfc/rfc9110`
- RFC 9111 HTTP Caching: `https://www.rfc-editor.org/rfc/rfc9111.html`
- Cross-Site ETag Length Leak: `https://blog.arkark.dev/2025/12/26/etag-length-leak`
- COSI Attacks, NDSS 2020: `https://publications.cispa.saarland/3329/`
- The Leaky Web, IEEE S&P 2023: `https://publications.cispa.saarland/3892/`
- OWASP XS-Leaks Cheat Sheet: `https://cheatsheetseries.owasp.org/cheatsheets/XS_Leaks_Cheat_Sheet.html`
- OWASP WSTG Browser Cache Weaknesses: `https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/04-Authentication_Testing/06-Testing_for_Browser_Cache_Weaknesses`
- MDN XS-Leaks: `https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XS-Leaks`
