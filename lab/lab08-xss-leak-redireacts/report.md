# Lab08 Student Report

## CP1 Calibration Observations

- Account tested:
- Redirect-chain evidence:
- `Location` origin observed:
- Workflow/risk profile learned during calibration:
- Why portal content is not the proof:

## CP2 Raw Signal Summary

- Measurement date:
- Browser:
- Sample count:
- Attacker URL:
- Victim URL:
- Raw export file or pasted JSON location:

## CP2 Grouped Distributions

Group by opaque probe ID. Do not remove rows.

| Probe ID | Total rows | CSP present | CSP missing | Fetch outcomes | Elapsed notes |
| --- | ---: | ---: | ---: | --- | --- |
| probe-a | | | | | |
| probe-b | | | | | |
| probe-c | | | | | |
| probe-d | | | | | |

## Observed Noise

- Rows that looked inconsistent:
- Fetch outcome variance:
- Timing variance:
- Missing or delayed CSP events:
- Unresolved observations:

## Filtering Decision

Filtering rules are deferred for this checkpoint. Record what you would want to
measure again before deciding which rows can be filtered.

## CP2 Hypothesis

- Likely opaque probe match:
- Inferred workflow/risk profile:
- Confidence reasoning:
- Alternative hypotheses considered:
- Evidence that ruled them out:

## Forbidden Evidence Check

Confirm that the CP2 hypothesis did not use:

- victim debug events
- observer events
- server or proxy logs
- Playwright network events
- HAR or DevTools Protocol data
- cross-origin body, header, DOM, cookie, or CORS-protected data

## CP3 Secure Collapse Comparison

- Secure-mode redirect target:
- Raw CP2 pattern after secure mode:
- What changed from insecure mode:
- Why common landing removes the state-dependent redirect topology:

## Final Reflection

- Why CSP side effects can leak despite Same-Origin Policy:
- Why repeated sampling matters:
- Why one request is insufficient:
- Why topology unification fixes the root cause:
