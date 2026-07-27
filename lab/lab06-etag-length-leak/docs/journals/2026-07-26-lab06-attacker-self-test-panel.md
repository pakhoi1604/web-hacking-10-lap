# Lab06 Attacker Self-Test Panel & Bot Infrastructure Refactor

**Date**: 2026-07-26 16:17
**Severity**: Medium
**Component**: lab06 XS-leak exploit; infra/bot placement; attacker UI
**Status**: Resolved

## What Happened

Two related commits shipped:

1. **Bot refactor (2652bb1)**: moved admin bot from `attacker/bot/` → `infra/bot/`. Reason: bot holds flag and visits victim URL (infrastructure role), not attacker tooling. Misplacement under `attacker/` invited students to rewrite it in-scope. Updated docker-compose contexts, test paths, removed redundant `.dockerignore` entry, added scope notes to CP2.md and guide.md.

2. **Self-test UX (d2e5839)**: added in-DOM observation panel + GUI Start button so students can test exploit *before* submitting to bot. Problem: no feedback loop; rate-limited bot doesn't show what actually leaked. Architectural clarity: exploit is JS running *inside browser session holding the secret*, not an endpoint. Solution: `debug()` now dual (beacon + DOM panel); Start button (user-gesture) opens windows lazily; bot still auto-runs on load (puppeteer allows popups). Self-test flow: student plants known note via victim UI → runs exploit in GUI → watches panel leak that note → then submits to bot. Only `debug()` is dual to avoid over-engineering (flag builds visibly from HIT rows).

## The Brutal Truth

Design went through painful clarification rounds because initial spec drifted toward unnecessary complexity: auto-`plant=` param, server-side dashboard, misconception that bot could "call endpoints." User pushed back correctly; we stripped it down. The right move, but burned cycles.

Code review caught a **HIGH bug**: CP2 answer B4 had trailing `run();` incompatible with new auto-run scaffold (double-run before `openWindows()` resolves). Student submitting this would fail the self-test loop silently. Also found double-click race on Start button.

## Technical Details

- Contracts: 37/37 static tests pass; parity contract added for new self-test path.
- M3 Docker regression: vulnerable stack `leaked=true` (bot auto-run intact), patched stack `leaked=false`.
- Fixed double-run: removed stray `run();` from CP2 B4. Hardened Start race: `running` re-entry guard + button disable during execution.
- Call chain: `openWindows()` → `debug()` (dual) → appends to DOM + beacons `/debug`; flag field removed entirely (builds from HIT rows).

## Root Cause Analysis

1. **Over-engineering urge**: scope creep into params and dashboards stemmed from "let's make testing easier" without asking "what's minimal viable feedback?" User correctly resisted.
2. **Stray `run();`**: CP2 answer was copy-pasted from old scaffold; new auto-run scaffold in skeleton wasn't reflected in answer, creating a hidden contract violation. Contract tests caught it post-commit.

## Lessons Learned

- **Architectural clarity is force multiplier**: once we nailed "exploit runs in browser, not via endpoint" everything else fell into place. Spend time on this *before* coding.
- **Contract parity matters**: the new self-test path *must* exercise the same code as bot-path. Added explicit parity test; prevents answer drift.
- **Always scrub answers when scaffolds change**: CP2.md auto-run scaffold updated, but answer code wasn't re-reviewed. Added review checklist item.
- **Minimal dual behavior > dashboard**. Keeping only `debug()` dual (no leak/report dual) meant fewer state machines, clearer intent.

## Next Steps

- Communicate to students: exploit self-test is now *expected workflow* before bot submission. Update lab notes if they still say "submit directly to bot."
- Monitor M3 regression weekly; if leaked=true drifts, bot auto-run broke.
