# Lab09: Converted Attacker Binary to CTF Fill-in-the-Blank Exercise

**Date**: 2026-07-24 21:03  
**Severity**: Medium  
**Component**: lab09-http2-connect / pedagogical design  
**Status**: Done (open thread on scope)

## What Happened

Rewrote docs (CP1, CP2, CP2b, guide.md, glossary.md) to teach via learning framework (xác nhận → payload → kết quả), then converted the provided Go HTTP/2 CONNECT attacker into a CTF-style skeleton: student fills six TODO blocks (readServerSettings, allocID, writeConnect, Scan, classify, Tunnel) to complete an attack client. Throttle() left as worked example.

## Technical Design

Split `attacker/h2client.go` → **h2conn.go** (given: Dial, preface, frame loop, PING/GOAWAY teardown) + **attack.go** (student: 120 LOC across six blocks). Extracted classify() seam so student writes oracle verdict logic only, not the entire read loop.

Used Go build tags (`//go:build !solution` and `//go:build solution`) to produce two binaries from one source: `client` (panics unfilled) and `client-solution` (reference). Chose tags over a solution/ subdir because Go's build constraint system requires same package namespace. Dockerfile builds both.

Created grader test (tests/attack-grader.test.js, gated by LAB09_RUNTIME=1): runs client-solution as reference, then asserts skeleton client fails on invocation—proving done vs. undone. Answers in CP docs copied from attack_solution.go (single source of truth).

## Why

User's concern: "run the provided file" teaches attack *recognition*, not *construction*. For HTTP/2 CONNECT tunneling, the mechanism IS the code—students must write the oracle and tunnel logic, not just execute it. This makes lab09 an outlier among nine run-and-observe labs (trade-off documented in CP1). Vendored golang.org/x/net shields HPACK/framer plumbing; student writes real attack logic.

## Verification

Both build tags compile+vet clean. Refactor confirmed behavior-identical (scan/tunnel/throttle output unchanged). `LAB09_RUNTIME=1 npm test` = 19/19 pass. code-reviewer flagged: removed stray attacker binary, added .gitignore, corrected CP1 h2client.go path reference.

## Open Thread

Extend same fill-in-blank pattern to lab06/lab08 (also ship attacker/) for course consistency—deferred pending user decision.
