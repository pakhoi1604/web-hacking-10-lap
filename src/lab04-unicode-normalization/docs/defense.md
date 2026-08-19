# Defense Remediation

This document shows only the remediation sections for the fixed Lab04 defense app.

## Identity Canonicalization Remediation

### What changed

The defense app normalizes and validates the username before registration, login, session binding, profile authorization, and profile lookup. Account uniqueness is enforced with one canonical username key, so raw forms such as `café` and `café` cannot create two separate accounts that collapse to the same identity. Passwords stay raw and are compared exactly as submitted.

### Why it needed to change

The vulnerable flow let different raw username strings enter the account store while later logic used a normalized lookup key. That split made identity checks and profile retrieval disagree about which account was being used.

### Why this change

Using one canonical account key makes every identity decision compare the same representation. It still permits legitimate Unicode identifiers after validation, but it blocks duplicates that only differ by Unicode representation. Passwords are kept field-specific because normalizing secrets would silently change what the user typed.

## Route Canonicalization Remediation

### What changed

The defense docs route decodes a path segment once, normalizes it, rejects canonical slashes, backslashes, traversal tokens, malformed encodings, double-encoded path controls, and slugs outside the allowlist, then dispatches only after those checks pass.

### Why it needed to change

The vulnerable flow allowed the proxy-facing path representation and the app-facing canonical route representation to diverge. A route that looked like a student docs slug before normalization could become an administrative destination after normalization.

### Why this change

The route boundary is enforced after canonicalization because authorization and dispatch must agree on the same path representation. Rejecting transformed separators and traversal tokens is safer than trying to reinterpret them as valid document names.

## Diagnostic Display Remediation

### What changed

Diagnostics keep the raw input for analysis, but HTML-significant characters are escaped and long code-point lists are capped before display.

### Why it needed to change

The lab needs to show raw Unicode evidence, but diagnostic output should not render attacker-controlled text as markup or create unbounded output.

### Why this change

Escaped raw text preserves the evidence needed for Unicode analysis while keeping the portal display stable. Capping long sequences keeps combining-mark payloads useful for teaching without letting them dominate the response.
