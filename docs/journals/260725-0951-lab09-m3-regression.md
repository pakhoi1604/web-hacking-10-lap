# Lab09 M2→M3: Regression Harness & Committed Evidence

**Date**: 2026-07-25 09:51
**Severity**: Medium
**Component**: lab09-http2-connect
**Status**: Resolved

## What Happened

Lab09 was maturity M2: insecure/secure differential proven but only by running two separate manual test cycles with different env vars. The M3 requirement is automated regression + committed evidence artifact. Built tests/regression.mjs following lab07's pattern: 3-row matrix (vulnerable default / patched with RBAC default-deny / patched-strict with connect:false), one command, fresh Docker per row, writes summary.json with env digests and per-row verdicts. Static guard tests/evidence-contract.test.js verifies existence, format, and defense floor (≥1.34.13) on every npm test run.

## The Brutal Truth

The harness has twisted verdict semantics that are dangerously easy to invert. Refused CONNECT exits non-zero by design—reading exit code flips the verdict. Empty or silent output can fake a pass if you don't force POSITIVE proof signals per row. Code review caught three real issues here. This is the kind of test that ships broken without discipline.

## Technical Details

**Design decisions that matter:**
- **Verdict source**: SIGNALS in access logs (RBAC denial entries, capability flags, config markers), never exit codes
- **Positive proof per row**: patched=rbac_access_denied log entry + codecAlive signal; strict=codecDisabled config marker present AND no RBAC path (distinguishes config B from fallback)
- **Container isolation**: fresh compose per row keeps proxy logs clean
- **Restore guarantee**: try/finally restores insecure default and writes summary reflecting actual run state (failure marker on error, never stale pass:true)

**Code review caught 3 real issues (all fixed):**
- H1: strict row could green under silent config-A fallback → added config-B-specific codecDisabled guard
- H2: error path skipped restore, left stale pass:true in evidence → wrapped in try/finally + failure marker
- M3: defense floor was exact-match string → made it numeric >=1.34.13 comparison

## Verification

node tests/regression.mjs: all 3 rows PASS, exit 0, summary.json written with pass:true, both Envoy digests logged. npm test 19 pass 0 fail. Insecure stack restored. Committed.

## Lessons Learned

Regression harnesses with inverted verdict semantics need explicit documentation of the inversion and forced positive proof signals per row. Silence is never evidence of success. When transport-level behavior (exit codes, timing) inverts meaning, centralize the interpretation and code-review it. This class of test is not optional review material.

## Open Threads

CI (.github/workflows) intentionally out-of-scope—repo has no CI yet and lab07 reached M3 without it. The regression driver is structured to be CI-ready if wanted later.
