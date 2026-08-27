const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function learnerDocs() {
  return [
    read('README.md'),
    read('guide.md')
  ].join('\n');
}

test('student workflow needs only Docker Compose and loopback GUI URL', () => {
  const docs = learnerDocs();

  assert.match(docs, /docker compose up --build/);
  assert.match(docs, /http:\/\/127\.0\.0\.1:3001\/vnc\.html\?autoconnect=true&resize=remote/);
  assert.doesNotMatch(docs, /\bsudo\s+.*\/etc\/hosts|echo .*>>\s*\/etc\/hosts/i);
  assert.doesNotMatch(docs, /\bapt\s+install\s+.*vnc|\bbrew\s+install\s+.*vnc/i);
});

test('docs use HTTP noVNC and document the approved defense overlay', () => {
  const docs = learnerDocs();

  assert.match(docs, /noVNC/i);
  assert.doesNotMatch(docs, /https:\/\/127\.0\.0\.1:3001|certificate warning|Selkies/i);
  assert.doesNotMatch(docs, /http:\/\/127\.0\.0\.1:6080/i);
  assert.match(docs, /docker-compose\.secure\.yml/);
  assert.match(docs, /defense\//);
});

test('documentation distinguishes fixture success from oracle success', () => {
  const guide = read('guide.md');
  assert.match(guide, /Không coi fixture startup là exploit reproduction/);
  assert.match(guide, /inconclusive/);
});
