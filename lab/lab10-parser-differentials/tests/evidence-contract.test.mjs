// Evidence guard (M3): the committed regression summary must record the confirmed
// differential — insecure=PARENT_APPLIED, secure=DEFAULT_APPLIED, validator blind —
// and every regression check must pass. Run `npm run regression` to (re)generate it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const labRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

test('evidence/regression/summary.json exists and is well-formed', () => {
  const raw = readFileSync(join(labRoot, 'evidence/regression/summary.json'), 'utf8');
  const s = JSON.parse(raw);
  assert.equal(s.lab, 'lab10-parser-differentials');
  assert.equal(s.witness, 'corpus/tagged.yaml');
  assert.ok(Array.isArray(s.checks) && s.checks.length >= 5);
});

test('summary records the confirmed parser differential', () => {
  const s = JSON.parse(readFileSync(join(labRoot, 'evidence/regression/summary.json'), 'utf8'));
  assert.equal(s.insecure.tagged.result, 'PARENT_APPLIED', 'insecure leaks parent import');
  assert.equal(s.secure.tagged.result, 'DEFAULT_APPLIED', 'secure closes the differential');
  assert.equal(s.insecure.validatorParse.hasParent, false, 'validator A was blind to parent');
  assert.equal(s.differentialConfirmed, true);
  assert.equal(s.allPassed, true, 'all regression checks passed');
});
