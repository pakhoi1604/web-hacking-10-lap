# CP3 Defense Remediation

## Cache Policy

Private user-specific responses use `Cache-Control: no-store`. This is stronger than `no-cache`: `no-cache` may still store a response and revalidate it later, while `no-store` tells caches not to store the request or response.

## Validator Policy

Secure mode does not emit ETags for private HTML routes. A stable validator that never depends on private response shape could also be safe, but disabling validators is the simplest remediation for this lab.

## Browser Isolation

The guide also discusses COOP, CSP `frame-ancestors`, SameSite cookies, and Fetch Metadata as defense-in-depth controls.

## Testing Policy

Regression tests must fail if a private resource regains a private-state-dependent ETag, loses `Cache-Control: no-store`, keeps informative attacker-origin history measurements, or disables public static asset caching.
