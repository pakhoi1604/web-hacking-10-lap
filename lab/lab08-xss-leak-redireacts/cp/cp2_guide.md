# CP2 Reasoning Guide

Use this guide after collecting raw rows from the CP2 attacker page.

## Raw Distributions

Group rows by opaque probe ID. For each group, count:

- CSP event present/missing,
- navigation outcome (csp-violation-before-navigation, csp-report-received, popup-blocked, timeout),
- raw schema fields (`navigation`, `cspEvent`, `cspReport`, `timing`),
- popup opened,
- event count and report count,
- violation count,
- elapsed time range,
- inconsistent rows.

No synthetic noise is added. Filtering rules are deferred until you can explain
the natural browser/runtime variance you observed.

If every probe is present, or every probe is missing, record a no-signal
failure. Those matrices do not identify a role.

## Boundaries

Do not use debug endpoints, observer events, server logs, proxy logs, DevTools
Protocol, HAR, Playwright network events, response URLs, response headers,
response bodies, victim DOM, or cookies as CP2 evidence.

## Comparison

The `/cp2-reference` page and fetch audit harness preserve the older
fetch/connect-src comparison. Use them only to compare subrequest behavior with
the primary top-level navigation behavior.
