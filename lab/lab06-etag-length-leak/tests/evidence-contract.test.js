// M3 evidence guard: static assertion that the committed regression evidence
// exists and records an all-pass before/after differential. Runs in the fast
// `npm test` path (no Docker) so the artifact cannot silently rot. Regenerate it
// with `./script.sh regression` (or `npm run regression`) — never hand-edit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const summaryPath = join(root, "evidence", "regression", "summary.json");

test("M3 evidence: regression summary exists and is all-pass", () => {
  assert.ok(existsSync(summaryPath),
    "missing evidence/regression/summary.json — run ./script.sh regression");
  const s = JSON.parse(readFileSync(summaryPath, "utf8"));
  assert.equal(s.pass, true, "regression overall verdict is not pass");
  assert.ok(Array.isArray(s.matrix) && s.matrix.length >= 2, "matrix must have >= 2 rows");
  for (const row of s.matrix) {
    assert.equal(row.pass, true, `row "${row.label}" did not pass`);
  }
});

test("M3 evidence: records the pinned environment (node digests + puppeteer)", () => {
  const s = JSON.parse(readFileSync(summaryPath, "utf8"));
  assert.match(s.env.nodeVictim, /@sha256:[0-9a-f]{64}/);
  assert.match(s.env.nodeDefense, /@sha256:[0-9a-f]{64}/);
  // puppeteer version pins the bot's Chromium revision (the behaviour knob).
  assert.match(s.env.puppeteer, /^\d+\.\d+\.\d+$/);
});

test("M3 evidence: the differential covers vulnerable AND patched", () => {
  const s = JSON.parse(readFileSync(summaryPath, "utf8"));
  const vuln = s.matrix.find((r) => r.label === "vulnerable");
  const patched = s.matrix.find((r) => r.label === "patched");
  assert.ok(vuln, "no vulnerable row");
  assert.ok(patched, "no patched row");
  // The M3 before/after: vulnerable leaks the flag, patched does not.
  assert.equal(vuln.observed.leaked, true, "vulnerable row should leak the flag");
  assert.equal(patched.observed.leaked, false, "patched row should not leak the flag");
});
