# Lab08 Phase 5 Harness Summary

Generated: 2026-07-03T05:53:34.730Z

Run ID: `f166c09f-8ce7-407c-b708-7fbb0a38b8ef`

## Result

- Harness result: PASS
- Sample count per scenario: 3
- Observation surface: CSP `connect-src` browser policy side-effect baseline.

This is not a claim that Chrome connection-pool prioritization was reproduced.

## Scenario Summary

```json
[
  {
    "scenarioId": "insecure-admin",
    "state": "admin",
    "mode": "insecure",
    "expectedTarget": "admin",
    "inferredTarget": "admin",
    "passed": true,
    "confidence": 1,
    "noise": 0,
    "scores": {
      "guest": 0,
      "user": 0,
      "admin": 3,
      "landing": 0
    },
    "samples": 3,
    "rows": 12
  },
  {
    "scenarioId": "insecure-guest",
    "state": "guest",
    "mode": "insecure",
    "expectedTarget": "guest",
    "inferredTarget": "guest",
    "passed": true,
    "confidence": 1,
    "noise": 0,
    "scores": {
      "guest": 3,
      "user": 0,
      "admin": 0,
      "landing": 0
    },
    "samples": 3,
    "rows": 12
  },
  {
    "scenarioId": "insecure-user",
    "state": "user",
    "mode": "insecure",
    "expectedTarget": "user",
    "inferredTarget": "user",
    "passed": true,
    "confidence": 1,
    "noise": 0,
    "scores": {
      "guest": 0,
      "user": 3,
      "admin": 0,
      "landing": 0
    },
    "samples": 3,
    "rows": 12
  },
  {
    "scenarioId": "secure-admin",
    "state": "admin",
    "mode": "secure",
    "expectedTarget": "landing",
    "inferredTarget": "landing",
    "passed": true,
    "confidence": 1,
    "noise": 0,
    "scores": {
      "guest": 0,
      "user": 0,
      "admin": 0,
      "landing": 3
    },
    "samples": 3,
    "rows": 12
  },
  {
    "scenarioId": "secure-guest",
    "state": "guest",
    "mode": "secure",
    "expectedTarget": "landing",
    "inferredTarget": "landing",
    "passed": true,
    "confidence": 1,
    "noise": 0,
    "scores": {
      "guest": 0,
      "user": 0,
      "admin": 0,
      "landing": 3
    },
    "samples": 3,
    "rows": 12
  },
  {
    "scenarioId": "secure-user",
    "state": "user",
    "mode": "secure",
    "expectedTarget": "landing",
    "inferredTarget": "landing",
    "passed": true,
    "confidence": 1,
    "noise": 0,
    "scores": {
      "guest": 0,
      "user": 0,
      "admin": 0,
      "landing": 3
    },
    "samples": 3,
    "rows": 12
  }
]
```

## Required Sample Fields

Every attacker-observed and debug sample row includes:

- `runId`
- `scenarioId`
- `state`
- `mode`
- `sampleIndex`
- `requestId`

## What The Attacker Could Observe

- Page JavaScript return values from `securitypolicyviolation` events.
- Page JavaScript `fetch` resolution or rejection under CSP.

## What Only The Observer Or Harness Could Observe

- Victim state and mode configured before each scenario.
- Actual redirect target from victim ground-truth logs.
- Playwright browser version and execution metadata.

## What Was Excluded From Inference

- Playwright network events.
- HAR and DevTools Protocol data.
- Proxy logs and server logs.
- `response.url()` and `request.redirectedFrom()`.
- Cross-origin response body, headers, DOM, cookies, or CORS-protected data.

## Output Files

- `raw/attacker-observed/phase5-attacker-observed.json`
- `raw/ground-truth/phase5-ground-truth.json`
- `raw/debug-trace/phase5-debug-notes.json`
- `browser-metadata.json`
