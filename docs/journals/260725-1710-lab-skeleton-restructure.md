# Lab Skeleton Restructure (8 labs)

**Date:** 2026-07-25
**Scope:** lab01-04, lab06-09 (lab05, lab10 excluded)
**Branch:** restructure/lab-skeleton-conformance

## Goal

Align labs with the target skeleton: per-lab `docker-compose.yml / victim / infra
/ guide.md / defense / tests`, plus repo-level `docs/glossary.md` +
`docs/setup-lab-env.md`. Most labs deviated (duplicated docs, missing guide,
missing infra slot).

## Decisions (user-approved)

- Consolidate `glossary.md` + `setup-lab-env.md` → repo `/docs` (delete per-lab).
- Keep per-lab `script.sh` (no repo `/scripts`).
- Keep all extra artifacts (`attacker/`, `evidence/`, `plans/`, `docs/` CP notes,
  `reproducibility.md`, secure compose).
- Add `infra/` only to lab07; leave lab09's `internal-a/observer/capture` as-is.

## What changed

- Created `docs/glossary.md`, `docs/setup-lab-env.md` (per-lab sections); removed
  15 per-lab copies.
- Repointed doc-reading tests: lab04 `normalization.test.js` (U-DOC-001), lab08
  `skeleton-contract` + `cross-platform-contract`. Fixed lab06 guide links,
  lab03 readme layout.
- Added `lab03/guide.md` (checkpoint walkthrough) and `lab07/infra/README.md`
  (documents in-app cache; no proxy service).

## Gotcha — Unicode byte fidelity

First hand-authored `docs/glossary.md` silently NFC-normalized lab04's
deliberately-decomposed `café` (`e`+U+0301, bytes `65 cc 81`) into composed `é`
(`c3 a9`), breaking the byte-exact U-DOC-001 assertion. Fix: regenerate the
per-lab glossary sections directly from committed git bytes
(`git show HEAD:.../glossary.md`), demoting headings only. Lesson: never retype
Unicode-sensitive fixtures — splice original bytes.

## Verification

- Skeleton conformance: all 8 pass (lab09 `infra/` waived by decision).
- lab08 contract suite 41/41; lab06 34/34; lab04 U-DOC-001 fixed.
- Pre-existing (out-of-scope) fails: lab04 U-CP-002/003 assert `deprecated/CP4.md`
  which is absent — unrelated files, unmodified here.

## Open questions

None.
