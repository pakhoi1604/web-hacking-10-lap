const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
// Repo /docs holds the consolidated glossary + environment setup shared by all labs.
const repoDocs = path.resolve(root, '..', '..', 'docs');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function readDoc(fileName) {
  return fs.readFileSync(path.join(repoDocs, fileName), 'utf8');
}

test('student workflow needs only Docker Compose and loopback GUI URL', () => {
  const docs = [
    read('README.md'),
    read('guide.md'),
    readDoc('setup-lab-env.md')
  ].join('\n');

  assert.match(docs, /docker compose up --build/);
  assert.match(docs, /https:\/\/127\.0\.0\.1:3001\//);
  assert.doesNotMatch(docs, /\bsudo\s+.*\/etc\/hosts|echo .*>>\s*\/etc\/hosts/i);
  assert.doesNotMatch(docs, /\bapt\s+install\s+.*vnc|\bbrew\s+install\s+.*vnc/i);
});

test('docs do not make obsolete noVNC claims and document the approved defense overlay', () => {
  const docs = [
    read('README.md'),
    read('guide.md'),
    readDoc('setup-lab-env.md'),
    readDoc('glossary.md')
  ].join('\n');

  assert.doesNotMatch(docs, /open .*noVNC|http:\/\/127\.0\.0\.1:6080|vnc\.html/i);
  assert.match(docs, /docker-compose\.secure\.yml/);
  assert.match(docs, /defense\//);
  assert.match(docs, /Selkies/);
});

test('documentation distinguishes fixture success from oracle success', () => {
  const guide = read('guide.md');
  assert.match(guide, /fixture startup là exploit reproduction/);
  assert.match(guide, /inconclusive/);
});
