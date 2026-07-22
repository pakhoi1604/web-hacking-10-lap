const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const dnsDir = path.join(__dirname, '..', 'infra', 'dns');
const corefile = fs.readFileSync(path.join(dnsDir, 'Corefile'), 'utf8');
const dockerfile = fs.readFileSync(path.join(dnsDir, 'Dockerfile'), 'utf8');

test('CoreDNS maps attacker names to attacker IP', () => {
  assert.match(corefile, /attacker\.test:53/);
  assert.match(corefile, /attacker\.test/);
  assert.match(corefile, /\^\(\[A-Za-z0-9-\]\+\\\.\)\?attacker\\\.test\\\.\$/);
  assert.match(corefile, /172\.28\.240\.10/);
});

test('CoreDNS maps victim names to victim IP', () => {
  assert.match(corefile, /victim\.test:53/);
  for (const host of ['auth', 'admin', 'app']) {
    assert.match(corefile, new RegExp(host));
  }
  assert.match(corefile, /172\.28\.240\.20/);
});

test('CoreDNS refuses undeclared test and public names without forwarding', () => {
  assert.match(corefile, /rcode REFUSED/);
  assert.doesNotMatch(corefile, /\bforward\b/);
  assert.doesNotMatch(corefile, /\bproxy\b/);
});

test('DNS image is copy-only and digest pinned', () => {
  assert.match(dockerfile, /FROM coredns\/coredns:1\.12\.0@sha256:[a-f0-9]{64}/);
  assert.match(dockerfile, /COPY Corefile \/etc\/coredns\/Corefile/);
  assert.doesNotMatch(dockerfile, /RUN /);
});
