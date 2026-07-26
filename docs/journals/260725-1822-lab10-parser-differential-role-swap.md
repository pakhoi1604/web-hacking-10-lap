# Lab 10: Parser Differential Role Swap After Empirical Spike

**Date:** 2026-07-25 18:22
**Component:** lab10-parser-differentials (Technique #10)
**Status:** DONE (M3, non-committed; branch: restructure/lab-skeleton-conformance)

## Goal

Implement Lab 10 as a reproducible Docker lab for students, mirroring the GitLab Devfile `!binary` parser-differential vulnerability: one parser decodes a local YAML tag, the other leaves it encoded, allowing an attacker to bypass authorization.

## The Plan vs. Reality

**Original thesis (locked in plan validation):**
- Validator A = Ruby Psych (blind, doesn't decode `!!binary`/`!binary`)
- Executor B = Go yaml.v3 (catches `parent`, decodes tags)
- Mirrored GitLab case where one side decodes, the other doesn't

**Empirical spike reality:**
Before wiring the full lab, I ran a differential-detection spike in pinned Docker containers:
- Ruby 3.3-slim + Psych 5.1.2
- Go 1.23 + yaml.v3 v3.0.1
- 10 candidate YAML witnesses testing ASCII and binary `parent` keys

**Finding:** The thesis direction is **not reproducible on current versions**. The pure-ASCII `parent` key compares equal across encodings — all Ruby parsing idioms (`==`, `key?`, `[]`, `deep_symbolize_keys`+`key?(:parent)`, JSON round-trip) catch it. Even double-bang `!!binary` is decoded by BOTH parsers (no differential exists).

**The one witness that works:** Single-bang `!binary` LOCAL tag.
- Go yaml.v3: leaves it undecoded (key stays base64 `cGFyZW50`)
- Ruby Psych: decodes it (key becomes `parent`)
- **This is the REVERSE of the thesis.**

**Decision (user-approved via AskUserQuestion):** Swap roles → A = Go yaml.v3 (validator/blind), B = Ruby Psych (executor/decodes). Same mechanism as GitLab; only which side validates differs. Updated guide.md, reproducibility.md, and plan Validation Session 2.

## What Was Built

**Insecure stack (Docker verified live):**
- Benign YAML → `DEFAULT_APPLIED`
- Explicit `parent:` → `403 POLICY_DENIED`
- Tagged `!binary cGFyZW50` → `PARENT_APPLIED` (bypasses validator)
- Invalid YAML → `400`
- Marker written to lab volume (safe sink; lab stops before GitLab's file-write primitive)

**Secure stack (defense/ forked path):**
- Validator parses once → JSON DTO allowlist
- Executor consumes JSON only (no Psych in request path)
- Tagged witness → `DEFAULT_APPLIED` (differential closed)

**Isolation + gating:**
- Executor + internal registry on `internal: true` network (no egress)
- Only validator publishes 127.0.0.1:5010
- Oracle visible via HTTP status + public job profile only
- `/debug/parse` gated behind `GROUND_TRUTH=1`

**Verification:**
- Tests: `node --test tests/*.test.mjs` 9/9
- Regression: `./script.sh regression` 6/6, `evidence/regression/summary.json` committed with `differentialConfirmed=true`
- Lab reaches M3

## Gotchas & Fixes

**Node 25 breaking change:** `node --test <dir>/` no longer discovers a directory; needed `tests/*.test.mjs` glob to scan explicitly.

**Sinatra 4.x gotcha:** `Rack::Protection::HostAuthorization` 403'd internal service-name requests. Fixed with `set :host_authorization, { permitted_hosts: [] }`.

**Code review fixes (applied):**
- Defense Dockerfiles mislabeled INSECURE/Psych → relabeled
- Regression timestamp now stamped via `SUMMARY_TIMESTAMP` in script.sh
- URL-escape job id in both Go validators

**Accepted nits (2):**
- Unbounded in-memory JOBS map (acceptable for student lab)
- Marker filename not correlated to job_id (acceptable; stateless design)

## Lessons Learned

**The spike was worth its weight:** Before wiring the full lab stack, proving empirically that the thesis direction doesn't work on current library versions saved the entire build from being built wrong. "Prove the cause first" is not just QA hygiene — it's architectural risk reduction.

**Version-sensitivity is the top reproducibility risk.** A Ruby or Go YAML library update could flip which parser decodes `!binary`. Documented in reproducibility.md; future lab maintainers need to know this is version-locked, not timelessly correct.

**Role swaps are semantically cheap.** Changing which side validates vs. executes requires no mechanic changes — only documentation and test expectations. This flexibility saved the lab from being filed as "impossible."

## Verification

- Skeleton conformance: PASS
- Regression suite: 6/6 (marked DONE)
- Differential confirmed: yes (evidence committed)
- Code review feedback: DONE_WITH_CONCERNS, all fixes applied
- Live on Docker: PASS (benign, explicit, tagged, invalid all behave correctly)

## Open Questions

None.
