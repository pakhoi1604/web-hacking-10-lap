# Lab06 Glossary

## ETag

An HTTP entity tag is a validator for a specific representation of a resource. In this lab, insecure mode uses a weak validator shaped like `W/"1000-digest"`, where the hexadecimal size field changes when the private response crosses a length boundary.

Lab example: a search hit is 4096 bytes and starts with `1000`, while a miss is 4095 bytes and starts with `fff`.

## Weak Validator

A weak validator starts with `W/` and means two representations are semantically equivalent enough for cache validation, not necessarily byte-for-byte identical.

Lab example: the vulnerable private script uses a weak ETag because the lesson is about validator shape, not content integrity.

## Strong Validator

A strong validator identifies a representation precisely enough for byte-range caching and exact comparison.

Lab example: switching to a strong validator would not fix the issue if the value still depended on secret-specific response length.

## If-None-Match

`If-None-Match` is a conditional request header. A browser can send a cached ETag back to the server to ask whether the resource changed.

Lab example: the second script load sends `If-None-Match`; the lab guard shows how the header length itself can become observable.

## Conditional Request

A conditional request asks the server to apply a precondition before returning a full response.

Lab example: if the private script ETag matches and the header stays below the lab limit, the server returns `304 Not Modified`.

## 304 Not Modified

`304 Not Modified` tells the browser to reuse its cached response body.

Lab example: the attacker harness only observes that a cross-origin script load succeeded; it does not read the private body.

## 431 Request Header Fields Too Large

`431` means the server rejected a request because request headers were too large.

Lab example: the lab sets a tiny educational header limit so the one-byte ETag length difference is visible in a controlled setting.

## Cache-Control

`Cache-Control` tells browsers and shared caches how to store, revalidate, or avoid storing a response.

Lab example: insecure mode uses `private, max-age=0, must-revalidate`; secure mode uses `no-store` for private resources.

## Cache-Control: no-store

`no-store` tells caches not to store any part of the request or response.

Lab example: secure mode uses `no-store` because `no-cache` can still store and revalidate a response.

## Private Cache

A private cache is for one user agent, such as a browser cache.

Lab example: `Cache-Control: private` does not prevent the user's own browser from storing and revalidating a sensitive resource.

## Cache Revalidation

Revalidation checks whether a cached response is still fresh or reusable.

Lab example: the second script load revalidates and causes the browser to send `If-None-Match`.

## XS-Leak

An XS-Leak is a cross-site leak where an attacker infers information through browser-visible side effects without reading the protected response body.

Lab example: the attacker origin observes `script.onload` versus `script.onerror` from a cross-origin script element.

## Blind Oracle

A side channel that returns only a limited signal, not the protected response body or headers.

Lab example: the attacker probe reports only browser-observable fields such as `Attacker callback: script.onload`, `Raw browser event: event.type = load`, and `Original victim response: unavailable to attacker page`.

## Probe Setup

Probe setup names the challenge surface, challenge value, and product route being tested.

Lab example: CP1 shows surface `CP1 private note search`, challenge `alpha`, and victim route `/me/notes/search?q=alpha`.

## Comparison Support

Comparison support places two challenge values side by side so students can reason from behavior differences.

Lab example: the attacker table compares value, stable behavior, stability, and a student note without revealing hit/miss answers.

## Load Event

`load event` means the browser treated the cross-origin script load as completed and fired the attacker's `script.onload` callback.

Lab example: the shorter validator branch revalidates normally, so the attacker page can say `Attacker callback: script.onload` and `Raw browser event: event.type = load`.

## Error Event

`error event` means the browser treated the cross-origin script load as failed and fired the attacker's `script.onerror` callback.

Lab example: the longer validator branch reaches the lab header-boundary behavior, so the attacker page can say `Attacker callback: script.onerror` and `Raw browser event: event.type = error`.

## Timeout

`timeout` means the attacker page did not receive either `script.onload` or `script.onerror` within the bounded observation window.

Lab example: timeout is recorded as browser-observable behavior, but mixed timeout/load/error observations should be treated as inconclusive.

## Unstable

An inconclusive result when repeated probes disagree.

Lab example: the attacker scaffold repeats each observation 5 times and reports `unstable` if the browser events are mixed.

## Challenge Surface

The victim behavior students target with the oracle.

Lab example: CP1 uses private note search hit/miss, CP2 uses resource existence, and CP3 uses account state.

## Side Channel

A side channel leaks information through metadata or behavior rather than direct data access.

Lab example: the leaked signal is ETag header length, not note content.

## Same-Origin Policy

The same-origin policy blocks one origin from reading another origin's protected responses.

Lab example: `http://localhost:5106` cannot read `http://localhost:5006` response headers or body, but it can observe script load events.

## Same-Site

Same-site compares registrable site and scheme, while same-origin also includes host and port.

Lab example: the two lab URLs are different origins because their ports differ; cookie behavior is still documented because same-site rules affect browser requests.

## SameSite Cookie

`SameSite` controls whether cookies are sent with cross-site requests.

Lab example: insecure mode uses a permissive training setup; secure mode moves to stricter cookie behavior.

## Fetch Metadata

Fetch Metadata request headers such as `Sec-Fetch-Site` describe request context.

Lab example: secure mode rejects cross-site note writes when the browser marks them as cross-site.

## Cross-Origin-Resource-Policy

CORP lets a resource state which origins may load it.

Lab example: secure mode adds `Cross-Origin-Resource-Policy: same-origin` to the private script endpoint.

## Cross-Origin-Opener-Policy

COOP helps isolate browsing contexts across origins.

Lab example: the guide includes it as a defense-in-depth header for XS-Leak reduction.

## CSP frame-ancestors

The `frame-ancestors` directive controls which pages may frame a response.

Lab example: secure mode documents framing restrictions as part of the broader XS-Leak defense model.

## Browser History Oracle

A browser history oracle infers whether a navigation or resource state changed by observing browser-visible behavior.

Lab example: this lab uses script load/error rather than reading history entries directly, but both are XS-Leak-style observable side effects.
