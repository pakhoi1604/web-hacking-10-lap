# CP2 Guide - Reason From Raw Distributions

Use this guide after collecting CP2 raw rows. The attacker page is only a
measurement surface. It does not compute the answer.

No synthetic noise is added in this phase. Your job is to observe natural
browser/runtime variance first. Filtering rules are deferred until you can
justify them from the measured rows.

## 1. Separate Allowed And Forbidden Evidence

Allowed evidence:

- sample ID
- probe ID
- CSP event status
- fetch outcome
- elapsed time
- blocked URI count/value
- raw notes produced by attacker-origin JavaScript

Forbidden evidence:

- victim debug events
- observer events
- server or proxy logs
- Playwright network events
- HAR or DevTools Protocol data
- cross-origin response body, headers, DOM, cookies, or CORS-protected data

## 2. Group Raw Rows

Group rows by opaque probe ID. For each probe, count:

- total rows
- rows with CSP event present
- rows with CSP event missing
- fetch outcomes
- elapsed min, median, and visibly unusual values

Do not remove rows during this pass. Mark surprising rows as observations, not
as errors.

## 3. Compare Raw Distributions

Look for one probe whose rows are consistently different from the others. In
this lab's CSP baseline, a stable missing-event pattern is useful only if it
appears repeatedly and the other probes show a different pattern.

Avoid single-row conclusions. A one-sample result is not enough evidence for a
side-channel claim.

## 4. Discuss Observed Noise

Describe natural variance before proposing any filter:

- Did fetch outcomes vary?
- Did elapsed time spread noticeably?
- Did a probe produce mixed CSP event status?
- Did repeated samples remain stable across the run?

If you cannot explain a row, keep it in the report and label it as unresolved.

## 5. Form A Hypothesis

State the likely workflow/risk profile only after comparing raw distributions.
Your confidence should come from repeated measurements and alternatives ruled
out by the data, not from a label shown by the attacker page.

Keep validation ground truth separate. Use it only after the written reasoning
is complete.
