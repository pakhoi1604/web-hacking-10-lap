const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

test('student workflow needs only Docker Compose and loopback GUI URL', () => {
  const docs = [
    read('README.md'),
    read('guide.md'),
    read('setup-lab-env.md')
  ].join('\n');

  assert.match(docs, /docker compose up --build/);
  assert.match(docs, /https:\/\/127\.0\.0\.1:3001\//);
  assert.doesNotMatch(docs, /\bsudo\s+.*\/etc\/hosts|echo .*>>\s*\/etc\/hosts/i);
  assert.doesNotMatch(docs, /\bapt\s+install\s+.*vnc|\bbrew\s+install\s+.*vnc/i);
});

test('docs do not make obsolete noVNC or secure-mode claims', () => {
  const docs = [
    read('README.md'),
    read('guide.md'),
    read('setup-lab-env.md'),
    read('glossary.md'),
    read('report.md')
  ].join('\n');

  assert.doesNotMatch(docs, /open .*noVNC|http:\/\/127\.0\.0\.1:6080|vnc\.html/i);
  assert.doesNotMatch(docs, /secure mode implemented|defense service/i);
  assert.match(docs, /Selkies/);
});

test('documentation distinguishes fixture success from oracle success', () => {
  const guide = read('guide.md');
  const report = read('report.md');
  assert.match(guide, /fixture startup là exploit reproduction/);
  assert.match(guide, /inconclusive/);
  assert.match(report, /UPSTREAM_FIXED_THRESHOLD_FAILED/);
  assert.doesNotMatch(report, /failed fixed-threshold.*success/i);
});
