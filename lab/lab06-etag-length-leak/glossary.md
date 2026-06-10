# Lab06 Glossary

## ETag

An HTTP entity tag is a validator for a specific representation of a resource. In this lab, insecure mode uses a weak validator shaped like `W/"1000-digest"`, where the hexadecimal size field changes when the private response crosses a length boundary.

Lab example: a detailed private notes search hit uses the longer bucket, while the detailed miss uses the shorter bucket.

## Weak Validator

A weak validator starts with `W/` and means two representations are semantically equivalent enough for cache validation, not necessarily byte-for-byte identical.

Lab example: the vulnerable private HTML routes use weak ETags because the lesson is about validator shape, not content integrity.

## Strong Validator

A strong validator identifies a representation precisely enough for byte-range caching and exact comparison.

Lab example: switching to a strong validator would not fix the issue if the value still depended on private response shape.

## If-None-Match

`If-None-Match` is a conditional request header. A browser can send a cached ETag back to the server to ask whether the resource changed.

Lab example: the second browser navigation can send `If-None-Match`; the lab shows how the header length itself can become observable.

## Conditional Request

A conditional request asks the server to apply a precondition before returning a full response.

Lab example: if the private HTML route ETag matches and the header stays below the lab limit, the server returns `304 Not Modified`.

## 304 Not Modified

`304 Not Modified` tells the browser to reuse its cached response body.

Lab example: the attacker harness may observe a different browser history pattern for this path, but it does not read the private body.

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

Lab example: a repeated browser navigation can revalidate and send `If-None-Match`.

## XS-Leak

An XS-Leak is a cross-site leak where an attacker infers information through browser-visible side effects without reading the protected response body.

Lab example: the attacker origin observes raw browser history measurements from cross-origin HTML navigations.

## Blind Oracle

A side channel that returns only a limited signal, not the protected response body or headers.

Lab example: the attacker page reports only browser-observable fields: candidate path, run number, history length values, delta, outcome, and elapsed milliseconds.

## Private Notes Search

The MangaVault product surface used in this lab.

Lab example: `/me/notes/search?q=release&view=detailed` is a normal private HTML page with Compact and Detailed view modes.

## Detailed View

A search view that renders richer result cards, collection metadata, tags, and match context.

Lab example: the detailed hit naturally has a larger response body than the detailed miss.

## Compact View

A search view that renders shorter result cards for quick scanning.

Lab example: Compact view is part of the normal product UI, but the checkpoint calibration uses Detailed view.

## Bounded Prefix Property

A limited inference about one candidate character after a known prefix.

Lab example: CP2 asks which one candidate appears to follow `FLAG{`; it does not require full value recovery.

## Manual Comparison

Manual comparison means comparing candidate values and reasoning from raw rows in your notes.

Lab example: one candidate may repeatedly form a distinct history-length cluster while the others do not.

## Noisy Measurement

An inconclusive result when repeated raw rows do not show a clear pattern.

Lab example: the attacker scaffold repeats each observation 5 times and leaves the interpretation to the student.

## Side Channel

A side channel leaks information through metadata or behavior rather than direct data access.

Lab example: the leaked signal is ETag header length, not private note content.

## Same-Origin Policy

The same-origin policy blocks one origin from reading another origin's protected responses.

Lab example: `http://localhost:5106` cannot read `http://localhost:5006` response headers or body, but it can observe browser-visible navigation behavior.

## Same-Site

Same-site compares registrable site and scheme, while same-origin also includes host and port.

Lab example: the two lab URLs are different origins because their ports differ; cookie behavior is still documented because same-site rules affect browser requests.

## SameSite Cookie

`SameSite` controls whether cookies are sent with cross-site requests.

Lab example: insecure mode uses a permissive training setup; secure mode moves to stricter cookie behavior.

## Fetch Metadata

Fetch Metadata request headers such as `Sec-Fetch-Site` describe request context.

Lab example: secure deployments can use these headers as defense-in-depth for unwanted cross-site actions.

## Cross-Origin-Resource-Policy

CORP lets a resource state which origins may load it.

Lab example: secure mode removes private validators and uses `Cache-Control: no-store` so the navigation measurement loses its cached validator.

## Cross-Origin-Opener-Policy

COOP helps isolate browsing contexts across origins.

Lab example: the guide includes it as a defense-in-depth header for XS-Leak reduction.

## CSP frame-ancestors

The `frame-ancestors` directive controls which pages may frame a response.

Lab example: framing restrictions are part of the broader XS-Leak defense model.

## Browser History Measurement

Browser history measurement infers whether navigation behavior changed by observing browser-visible history length values.

Lab example: CP2 records initial history length, final history length, and delta for a small candidate set.
