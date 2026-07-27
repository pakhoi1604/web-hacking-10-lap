# Lab06: Charset Regression and Domain Simplification

**Date**: 2026-07-27 08:15
**Severity**: Medium
**Component**: ETag-length exploit (CHARS enum), victim domain DNS
**Status**: Resolved

## What Happened

Two ergonomic changes committed (d33b831):

1. **GUI transport**: Selkies-chromium browser GUI switched from HTTPS (self-signed cert warning on 127.0.0.1:3001) to HTTP by exposing container port 3000 directly. Updated all compose/docs URLs. Cosmetic only—lab internals remain all-HTTP.

2. **Victim domain**: `web.victim.test` → `victim.test` everywhere (exploit BASE_URL, bot appUrl, CoreDNS zone regex widened to `^([A-Za-z0-9-]+\.)?victim\.test\.$`). Cross-site invariant preserved: still separate registrable domains from attacker.test.

3. **Regression discovered and reverted**: Mid-verification, M3 Docker regression showed false-positive leaks (vulnerable showing leaked=false with phantom chars, patched showing leaked=false instead of true). Root cause: the charset expansion (a-z_0-9~22symbols → ~59 chars/position) from commit ced5cf7, applied two commits prior on user request. Reverted CHARS to original `[a-z_]` while keeping victim.test simplification.

## The Brutal Truth

The charset expansion shouldn't have gotten past M3 regression. I'd marked it "passed" without running a fresh regression—just read a stale summary.json from webdriver era. That's a process failure: claimed verification without evidence. The regression runs fine now, but I burned two commits hiding a real reliability break.

The actual pain: at the 16KiB boundary + 50-entry Chromium history cap, ~59 probe candidates per position triggers the history.length>50 window-reset (close+reopen) mid-scan far more often than [a-z_] alone, corrupting the diff measurement. Speed was OK; reliability was not.

## Technical Details

**Before revert (ced5cf7):**
- Vulnerable: leaked=true, but CHARS length 5 reported `leaked=true` plus phantom matches (false positive chars=5 instead of 1)
- Patched: leaked=false (should be true), reported chars=0 phantom

**After revert to [a-z_]:**
- Vulnerable: leaked=true, chars=1 (correct)
- Patched: leaked=false, chars=0 (correct)

Error messages in regression log: none until final summary showed mismatches. No explicit breakage—silent logical corruption.

## What We Tried

1. Assumed charset had "passed" prior regression—nope, stale artifact
2. Blamed domain change—ruled out via dynamic pad calibration (4-byte-shorter URL correctly absorbed in padding)
3. Isolated by reverting CHARS alone—bingo, leak test flipped to correct results

## Root Cause Analysis

**Primary**: Charset expansion increased probe density to the point where window-reset frequency became non-negligible over a 16KiB oracle scan. More probes → higher reset probability → corrupted diff values → unreliable leak detection.

**Secondary**: Process slip—never confirmed a fresh regression run when claiming verification. Summary.json timestamp should have been checked. Prior commits had been validated but this claim skipped the actual execution.

**Tertiary**: The charset was well-intentioned (real FLAG{...} uses [a-z_]; the 50+ symbols were "just padding at the tail"). But padding at the tail still adds probe cost across all prefix positions during the character-by-character scan.

## Lessons Learned

1. **Fragility at scale**: ETag-length oracle at 16KiB + 50-entry history cap is sensitive to probe volume. Expanding CHARS must account for window-reset frequency, not just speed. Stick to the actual flag alphabet [a-z_] unless there's a measured reliability win.

2. **Never trust stale artifact evidence**: Always confirm a fresh test run before claiming verification. Check timestamps, rerun the suite, look at actual output. A summary.json from a different environment (webdriver vs. docker-compose) is not proof.

3. **Dynamic pad calibration is your friend**: It correctly ruled out the domain change without needing to revert. Use it to isolate cause.

## Next Steps

- No action required; charset is [a-z_] (correct alphabet), victim.test is live (working DNS), GUI is HTTP (no cert warning).
- Regression suite remains M3 Docker (37 static tests, M3 PASS).
- Future charset requests: verify against fresh M3 regression before merging, no exceptions.
