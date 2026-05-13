# Defense Remediation

## Cache Policy

Private user-specific responses use `Cache-Control: no-store`. This is stronger than `no-cache`: `no-cache` may still store a response and revalidate it later, while `no-store` tells caches not to store the request or response.

## Validator Policy

Secure mode does not emit ETags for the private script endpoint. A stable validator that never depends on secret-specific response shape could also be safe, but disabling validators is the simplest remediation for this lab.

## Browser Isolation

Secure mode adds resource isolation on the private script endpoint with `Cross-Origin-Resource-Policy: same-origin`. The guide also discusses COOP, CSP `frame-ancestors`, SameSite cookies, and Fetch Metadata as defense-in-depth controls.

## Testing Policy

Regression tests must fail if a private resource regains a secret-dependent ETag or loses `Cache-Control: no-store`.
