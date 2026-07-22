const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const lab = require('../contracts/lab.json');

test('phase 1 skeleton directories and retained docs exist', () => {
  for (const dir of ['victim', 'attacker', 'infra/dns', 'contracts', 'tests', 'results']) {
    assert.equal(fs.statSync(path.join(root, dir)).isDirectory(), true, dir);
  }

  for (const file of lab.lab.baseline.retainedDocumentation) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});

test('contract freezes insecure-only service scope', () => {
  assert.equal(lab.lab.mode, 'insecure-only');
  assert.deepEqual(lab.contracts.services.approvedRuntimeServices, [
    'victim',
    'attacker',
    'dns',
    'browser'
  ]);
  assert.equal(lab.contracts.services.networks.lab.internal, true);
  assert.equal(lab.contracts.services.networks.gui.internal, false);
  assert.deepEqual(lab.contracts.services.networks.gui.attachedServices, ['browser']);
  assert.equal(lab.contracts.services.hostPublishedPorts.length, 1);
  assert.equal(lab.contracts.services.hostPublishedPorts[0].host, '127.0.0.1');
  assert.equal(lab.contracts.services.hostPublishedPorts[0].hostPort, 3001);
});

test('active tree excludes defense, secure overlay, and custom browser Dockerfile', () => {
  const forbidden = [
    'defense',
    'docker-compose.secure.yml',
    'infra/browser/Dockerfile'
  ];

  for (const entry of forbidden) {
    assert.equal(fs.existsSync(path.join(root, entry)), false, entry);
  }
});

test('victim and attacker invariants are explicit', () => {
  assert.equal(lab.contracts.victim.loginRedirectStatus, 303);
  assert.equal(lab.contracts.victim.cookie.name, 'paper_role');
  assert.equal(lab.contracts.victim.cookie.httpOnly, true);
  assert.equal(lab.contracts.victim.cookie.sameSite, 'Lax');
  assert.equal(lab.contracts.attacker.sourceFaithfulUpstreamContract.socketLimit, 255);
  assert.equal(lab.contracts.attacker.sourceFaithfulUpstreamContract.holderHosts, 'sleep0.attacker.test through sleep254.attacker.test');
  assert.equal(lab.contracts.attacker.sourceFaithfulUpstreamContract.clockHost, '00000000000000000000.attacker.test');
  assert.equal(lab.contracts.attacker.sourceFaithfulUpstreamContract.clockPath, '/ssleep/500');
  assert.equal(lab.contracts.attacker.sourceFaithfulUpstreamContract.fixedThresholdExpression, 'result > 500');
});
