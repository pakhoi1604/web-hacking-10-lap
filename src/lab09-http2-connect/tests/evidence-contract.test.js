// M3 evidence guard: static assertion that the committed regression evidence
// exists and records an all-pass differential. Runs in the fast `npm test` path
// (no Docker) so the artifact cannot silently rot. Regenerate it with
// `./script.sh regression` (or `npm run regression`) — never hand-edit the JSON.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const summaryPath = path.join(__dirname, '..', 'evidence', 'regression', 'summary.json');

test('M3 evidence: regression summary exists and is all-pass', () => {
  assert.ok(fs.existsSync(summaryPath),
    'missing evidence/regression/summary.json — run ./script.sh regression');
  const s = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  assert.equal(s.pass, true, 'regression overall verdict is not pass');
  assert.ok(Array.isArray(s.matrix) && s.matrix.length >= 2, 'matrix must have >= 2 rows');
  for (const row of s.matrix) {
    assert.equal(row.pass, true, `row "${row.label}" did not pass`);
  }
});

test('M3 evidence: records the pinned environment (victim + defense Envoy digests)', () => {
  const s = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  // env-pin traceability: the differential must be tied to specific images.
  assert.match(s.env.envoyVictim, /@sha256:[0-9a-f]{64}/);
  assert.match(s.env.envoyDefense, /@sha256:[0-9a-f]{64}/);
  // defense Envoy must be a true FLOOR >= 1.34.13 (CVE-2026-26308 fix), so a patch
  // bump to 1.34.14+ still passes.
  const m = s.env.envoyDefense.match(/v(\d+)\.(\d+)\.(\d+)@sha256:/);
  assert.ok(m, 'defense Envoy not pinned as vX.Y.Z@sha256');
  const [maj, min, pat] = m.slice(1).map(Number);
  assert.ok(maj > 1 || (maj === 1 && (min > 34 || (min === 34 && pat >= 13))),
    `defense Envoy ${m[1]}.${m[2]}.${m[3]} < 1.34.13`);
});

test('M3 evidence: the differential covers vulnerable AND patched', () => {
  const s = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const labels = s.matrix.map((r) => r.label);
  assert.ok(labels.includes('vulnerable'), 'no vulnerable row');
  assert.ok(labels.some((l) => l.startsWith('patched')), 'no patched row');
  // vulnerable reproduces the SSRF (flag), patched does not — the M3 before/after.
  const vuln = s.matrix.find((r) => r.label === 'vulnerable');
  const patched = s.matrix.find((r) => r.label === 'patched');
  assert.equal(vuln.observed.flag, true, 'vulnerable row should reproduce the flag');
  assert.equal(patched.observed.flag, false, 'patched row should not reproduce the flag');
  assert.equal(patched.observed.rbacDenied, true, 'patched row should show rbac_access_denied');
});
