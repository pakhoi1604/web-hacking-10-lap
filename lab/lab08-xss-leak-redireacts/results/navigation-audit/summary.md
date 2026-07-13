# Lab08 Navigation Audit Navigation Oracle Validation

Generated: 2026-07-10T05:06:35.172Z

Run ID: `9af505ff-d20a-48c4-b40b-3a1795d5d3d0`

## Result

- Harness result: FAIL
- Classifier result: insecure-no-valid-single-probe-mapping
- Classifier version: 2026-07-10.1
- Observation surface: CSP `form-action` top-level popup navigation.
- Report collection: `report-uri` to attacker origin, polled same-origin.
- Sample count per account: 30
- Validation mode: insecure
- Expected no-violation mapping:
  - guest -> probe-a
  - user -> probe-b
  - admin -> probe-c
- Any popup-blocked rows: no
- Validation diagnostics: `validation/navigation-audit-navigation-diagnostics.json`
- No-signal outcomes such as `all-probes-present` and `all-probes-missing` are failures, not CP2 evidence.

## Diagnostics

```json
[
  {
    "state": "guest",
    "classification": "no-signal",
    "reason": "all-probes-present",
    "expectedProbe": "probe-a",
    "observedProbe": null,
    "byProbe": {
      "probe-a": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-b": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-c": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-d": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      }
    },
    "popupBlockedRows": 0,
    "mappingCorrect": false,
    "stableSingleNoViolationProbe": false,
    "noViolationProbe": null,
    "mode": "insecure"
  },
  {
    "state": "user",
    "classification": "no-signal",
    "reason": "all-probes-present",
    "expectedProbe": "probe-b",
    "observedProbe": null,
    "byProbe": {
      "probe-a": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-b": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-c": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-d": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      }
    },
    "popupBlockedRows": 0,
    "mappingCorrect": false,
    "stableSingleNoViolationProbe": false,
    "noViolationProbe": null,
    "mode": "insecure"
  },
  {
    "state": "admin",
    "classification": "no-signal",
    "reason": "all-probes-present",
    "expectedProbe": "probe-c",
    "observedProbe": null,
    "byProbe": {
      "probe-a": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-b": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-c": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      },
      "probe-d": {
        "rows": 30,
        "present": 30,
        "missing": 0,
        "popupBlocked": 0,
        "timeout": 0,
        "legacyTimeoutOrNavigated": 0
      }
    },
    "popupBlockedRows": 0,
    "mappingCorrect": false,
    "stableSingleNoViolationProbe": false,
    "noViolationProbe": null,
    "mode": "insecure"
  }
]
```

If this result is FAIL, do not present the navigation/form oracle as the primary
CP2 solution.
