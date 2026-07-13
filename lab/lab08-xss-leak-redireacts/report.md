# Lab08 Report Template

## CP1 Redirect Topology

- Account tested:
- Observed `Location` origin:
- Evidence captured:
- Explanation:

## CP2 Raw Signal Summary

- Victim account used:
- Sample count:
- Probe IDs tested:
- Raw fields captured:

## CP2 Grouped Distributions

```text
probe id | CSP event present | CSP event missing | navigation outcome | popup opened | event count | report count | notes
---------|-------------------|-------------------|--------------------|--------------|-------------|--------------|------
         |                   |                   |                    |              |             |              |
```

## Observed Noise

- Inconsistent rows:
- Timing variance:
- Browser/runtime notes:

## Filtering Decision

Filtering rules are deferred unless justified by observed natural variance.
No synthetic noise is added.

## Validation / Not Attacker-Visible

- Ground truth checked after raw inference:
- Why this was not used as the CP2 oracle:

## CP3 Secure Collapse Comparison

- Insecure-mode redirect target:
- Secure-mode redirect target:
- Evidence that secure mode collapses to `https://landing.lab08.test/`:
- Explanation of why the core fix is removing secret-dependent redirect
  topology:
