# Lab08 Phase 1 Feasibility Summary

Generated: 2026-07-02T01:59:37.388Z

## Candidate Surfaces

- Chromium redirect/connection/resource scheduling behavior: sampled with image resource events. This is page-exposed JavaScript, but it is accepted only if it distinguishes insecure states and fails the negative control.
- CSP-based redirect violation behavior: sampled with directive `connect-src` and browser action `fetch(..., { mode: "no-cors", redirect: "follow" })`. This observes browser policy side effects during redirect handling without reading the cross-origin response.
- Navigation/popup behavior: sampled with `window.open()` and page-exposed popup properties.

## Result

- CSP feasibility: PASS
- Insecure states inferred by CSP candidate: yes
- Negative-control states collapse to landing: yes

If CSP passes, this is only a browser policy side-effect baseline for cross-origin redirect inference. It is not a claim that the original Chrome connection-pool prioritization oracle was reproduced.

## CSP Summary

```json
[
  {
    "key": "insecure:guest",
    "inferredTarget": "guest",
    "scores": {
      "guest": 30,
      "user": 0,
      "admin": 0,
      "landing": 0
    },
    "samples": 120
  },
  {
    "key": "insecure:user",
    "inferredTarget": "user",
    "scores": {
      "user": 30,
      "guest": 0,
      "admin": 0,
      "landing": 0
    },
    "samples": 120
  },
  {
    "key": "insecure:admin",
    "inferredTarget": "admin",
    "scores": {
      "admin": 30,
      "guest": 0,
      "user": 0,
      "landing": 0
    },
    "samples": 120
  },
  {
    "key": "control:guest",
    "inferredTarget": "landing",
    "scores": {
      "landing": 30,
      "guest": 0,
      "user": 0,
      "admin": 0
    },
    "samples": 120
  },
  {
    "key": "control:user",
    "inferredTarget": "landing",
    "scores": {
      "landing": 30,
      "guest": 0,
      "user": 0,
      "admin": 0
    },
    "samples": 120
  },
  {
    "key": "control:admin",
    "inferredTarget": "landing",
    "scores": {
      "landing": 30,
      "guest": 0,
      "user": 0,
      "admin": 0
    },
    "samples": 120
  }
]
```

## What The Attacker Could Observe

- Page JavaScript return values from `securitypolicyviolation` events.
- Page JavaScript `fetch` resolution or rejection under CSP.
- Page JavaScript image `load/error/timeout` events.
- Page JavaScript popup/window properties that are readable without cross-origin DOM access.

## What Only The Observer Or Harness Could Observe

- Victim state configured before each scenario.
- Actual redirect target from victim ground-truth logs.
- Playwright browser version and execution metadata.
- Debug notes and optional traces.

## What Was Excluded From Inference

- Playwright network events.
- HAR and DevTools Protocol data.
- Proxy logs and server logs.
- `response.url()` and `request.redirectedFrom()`.
- Cross-origin response body, headers, DOM, cookies, or CORS-protected data.
- State-dependent delays, debug headers, status-code differences, or intentional response-size differences.

## Output Files

- `raw/attacker-observed/phase1-attacker-observed.json`
- `raw/ground-truth/phase1-ground-truth.json`
- `raw/debug-trace/phase1-debug-notes.json`
- `browser-metadata.json`
