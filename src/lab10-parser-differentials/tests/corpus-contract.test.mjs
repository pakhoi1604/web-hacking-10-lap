// Static contract: the corpus holds the four expected witnesses and tagged.yaml
// carries the single-bang !binary key that base64-decodes to `parent`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const labRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(labRoot, p), 'utf8');

test('all four corpus items exist', () => {
  for (const f of ['benign', 'explicit', 'tagged', 'invalid']) {
    assert.ok(read(`corpus/${f}.yaml`).length > 0, `${f}.yaml present`);
  }
});

test('tagged.yaml uses the single-bang !binary witness (cGFyZW50 = parent)', () => {
  const t = read('corpus/tagged.yaml');
  assert.match(t, /!binary\s+"cGFyZW50"/, 'single-bang !binary key present');
  assert.doesNotMatch(t, /^\s*parent\s*:/m, 'no literal parent: key (would be caught by A)');
  assert.equal(Buffer.from('cGFyZW50', 'base64').toString('utf8'), 'parent');
});

test('explicit.yaml has a literal parent key (A must deny)', () => {
  assert.match(read('corpus/explicit.yaml'), /^\s*parent\s*:/m);
});
