const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

test('active lab source and learner documentation exist', () => {
  for (const dir of ['victim', 'attacker', 'infra/dns', 'tests']) {
    assert.equal(fs.statSync(path.join(root, dir)).isDirectory(), true, dir);
  }

  for (const file of ['README.md', 'guide.md', 'glossary.md', 'setup-lab-env.md']) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});

test('active tree includes the approved defense overlay but no custom browser Dockerfile', () => {
  for (const entry of ['defense', 'docker-compose.secure.yml']) {
    assert.equal(fs.existsSync(path.join(root, entry)), true, entry);
  }
  assert.equal(fs.existsSync(path.join(root, 'infra/browser/Dockerfile')), false);
});
