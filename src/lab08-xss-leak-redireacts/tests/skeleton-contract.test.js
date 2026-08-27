const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
// Repo /docs holds the consolidated glossary + environment setup shared by all labs.
const repoDocs = path.resolve(root, '..', '..', 'docs');

test('active lab source and learner documentation exist', () => {
  for (const dir of ['victim', 'attacker', 'infra/dns', 'tests']) {
    assert.equal(fs.statSync(path.join(root, dir)).isDirectory(), true, dir);
  }

  // Per-lab guide/README live in the lab; glossary + setup are consolidated in repo /docs.
  for (const file of ['README.md', 'guide.md']) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
  for (const file of ['glossary.md', 'setup-lab-env.md']) {
    assert.equal(fs.existsSync(path.join(repoDocs, file)), true, `docs/${file}`);
  }
});

test('active tree includes the approved defense overlay and noVNC browser wrapper', () => {
  for (const entry of ['defense', 'docker-compose.secure.yml']) {
    assert.equal(fs.existsSync(path.join(root, entry)), true, entry);
  }
  assert.equal(fs.existsSync(path.join(root, 'infra/novnc/Dockerfile')), true);
  assert.equal(fs.existsSync(path.join(root, 'infra/novnc/start.sh')), true);
  assert.equal(fs.existsSync(path.join(root, 'infra/browser/Dockerfile')), false);
});
