const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');
const dnsDockerfile = fs.readFileSync(path.join(root, 'infra', 'dns', 'Dockerfile'), 'utf8');

function assertPinned(ref) {
  assert.match(ref, /:[^@\s]+@sha256:[a-f0-9]{64}$/);
  assert.doesNotMatch(ref, /:latest@/);
}

test('production image references are version and digest pinned', () => {
  const browserReference = 'linuxserver/chromium:version-cfb96b07@sha256:1de241edc4de970d4f0698e3407eedea65628d7222c291a098178f7185081207';
  assertPinned(browserReference);
  assert.match(compose, new RegExp(browserReference));
  assert.match(dnsDockerfile, /coredns\/coredns:1\.12\.0@sha256:[a-f0-9]{64}/);
  assert.doesNotMatch(compose, /:latest\b/);
  assert.doesNotMatch(dnsDockerfile, /:latest\b/);
});

test('browser service keeps the portable container constraints', () => {
  assert.match(compose, /shm_size:\s*2gb/);
  assert.match(compose, /host_ip:\s*127\.0\.0\.1/);
  assert.match(compose, /target:\s*3001/);
  assert.match(compose, /published:\s*"3001"/);
  assert.match(compose, /internal:\s*true/);
  assert.doesNotMatch(compose, /privileged:\s*true/);
  assert.doesNotMatch(compose, /network_mode:\s*host/);
  assert.doesNotMatch(compose, /\/var\/run\/docker\.sock/);
  assert.doesNotMatch(compose, /devices:/);
});

test('CHROME_CLI has only approved startup controls', () => {
  assert.match(compose, /http:\/\/auth\.victim\.test\/lab/);
  assert.match(compose, /--disable-quic/);
  assert.match(compose, /--no-first-run/);
  assert.match(compose, /--disable-background-networking/);
  assert.match(compose, /--disable-component-update/);

  for (const forbidden of [
    '--disable-popup-blocking',
    '--host-resolver-rules',
    '--proxy-server',
    '--load-extension',
    '--disable-features=CalculateNativeWinOcclusion',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling'
  ]) {
    assert.equal(compose.includes(forbidden), false, forbidden);
  }
});
