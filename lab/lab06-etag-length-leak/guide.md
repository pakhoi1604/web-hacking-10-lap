## Ethical Use

- Run this lab only on localhost or in a private Docker network.
- Do not expose any service from this lab to the public Internet.
- Do not test these techniques on external systems without explicit written authorization.
- Treat all flags/secrets as training data and focus on understanding and remediation.

# Lab06 - Cross-Site ETag Length Leak

## Scenario

MangaVault is a private reading workspace. A signed-in user can open a dashboard, search private notes, browse collections, and view settings.

Services:

- Victim app: `http://localhost:5006`
- Attacker harness: `http://localhost:5106`
- CP1 warm-up observer: `http://localhost:5006/observer/cache-trace`

The victim app is intentionally presented as a normal private web application. It does not display ETags, cache headers, oracle labels, challenge labels, answer mappings, or lab mode in the UI.

## Mission

Your mission is to prove that private response metadata can leak a bounded private property even when Same-Origin Policy prevents reading the victim response body or headers.

You will complete three checkpoints:

- CP1: infer whether a private note search has a match.
- CP2: infer whether a private collection/resource exists.
- CP3: infer whether the dashboard/account state matches a bounded guess.

Final proof must come from the attacker-origin harness and repeated blind observations. Direct victim HTTP metadata is warm-up evidence only.

## MangaVault Walkthrough

Use the victim app like a normal product:

1. Open `http://localhost:5006`.
2. Visit Dashboard, Private Notes, Collections, and Settings.
3. Use Private Notes search with your own keywords.
4. Use Collections to open collection slugs.
5. Keep Browser DevTools or Burp Suite available for HTTP metadata observation.

## Allowed Tools

- Browser DevTools Network tab.
- Burp Suite or OWASP ZAP as a local proxy.
- The CP1 warm-up observer.
- The attacker harness at `http://localhost:5106`.
- Local checkpoint scripts after you complete a run.

Do not use direct victim response body/header reads as final proof.

## Hints

- Compare how private routes behave on first load and reload.
- Watch `ETag`, `If-None-Match`, `Cache-Control`, status code, and content length in DevTools or Burp.
- The attacker page should report only raw browser-observable fields such as `Attacker callback: script.onload`, `Raw browser event: event.type = load`, and `Original victim response: unavailable to attacker page`.
- Use the attacker page's Probe Setup, Browser Action, Attacker Visibility, Repeated Behavior, Interpretation Prompt, and Comparison support sections to compare two challenge values.
- `script.onload` and `script.onerror` are callbacks on the attacker-created script element; they are not victim response bodies, status codes, or headers.
- A stable result requires repeated observations with the same browser event.
- If repeated observations disagree, treat the behavior as inconclusive.

## Evidence

For each checkpoint, collect:

- the victim product action you tested;
- warm-up HTTP metadata notes from DevTools, Burp, or the observer;
- attacker-origin output with repeated observations;
- the final bounded inference;
- a short explanation of why you did not rely on direct body/header reads as exploit proof.

## Submission

Submit:

- notes for CP1, CP2, and CP3;
- attacker-origin evidence for each checkpoint;
- the stable browser behavior or `unstable` result for each checkpoint;
- the attacker-visible fields, such as `Attacker callback: script.onerror` and `Raw browser event: event.type = error`;
- a comparison table row for at least two values on the same challenge surface;
- your bounded inference for each checkpoint;
- a short discussion of what cache behavior made the lab possible.

## Troubleshooting

- If the victim page does not load, confirm Docker is running and the proxy exposes `localhost:5006`.
- If the attacker page does not load, confirm the proxy exposes `localhost:5106`.
- If browser events are mixed, rerun the observation and record `unstable` if it remains inconsistent.
- If the observer has no data, perform a Private Notes search first, then reload `/observer/cache-trace`.

## References

- RFC 9110 HTTP Semantics: `https://www.rfc-editor.org/rfc/rfc9110`
- RFC 9111 HTTP Caching: `https://www.rfc-editor.org/rfc/rfc9111.html`
- Cross-Site ETag Length Leak: `https://blog.arkark.dev/2025/12/26/etag-length-leak`
- COSI Attacks, NDSS 2020: `https://publications.cispa.saarland/3329/`
- The Leaky Web, IEEE S&P 2023: `https://publications.cispa.saarland/3892/`
- OWASP XS-Leaks Cheat Sheet: `https://cheatsheetseries.owasp.org/cheatsheets/XS_Leaks_Cheat_Sheet.html`
- OWASP WSTG Browser Cache Weaknesses: `https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/04-Authentication_Testing/06-Testing_for_Browser_Cache_Weaknesses`
- MDN XS-Leaks: `https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XS-Leaks`
