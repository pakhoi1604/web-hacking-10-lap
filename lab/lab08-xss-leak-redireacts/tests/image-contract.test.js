const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const images = require('../contracts/images.json');
const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');
const dnsDockerfile = fs.readFileSync(path.join(root, 'infra', 'dns', 'Dockerfile'), 'utf8');

function assertPinned(ref) {
  assert.match(ref, /:[^@\s]+@sha256:[a-f0-9]{64}$/);
  assert.doesNotMatch(ref, /:latest@/);
}

test('production image references are version and digest pinned', () => {
  for (const image of Object.values(images.images)) {
    assertPinned(image.reference);
    assert.notEqual(image.tag, 'latest');
    assert.match(image.digest, /^sha256:[a-f0-9]{64}$/);
  }

  assert.match(compose, /lscr\.io\/linuxserver\/chromium:version-11e602ae@sha256:[a-f0-9]{64}/);
  assert.match(dnsDockerfile, /coredns\/coredns:1\.12\.0@sha256:[a-f0-9]{64}/);
  assert.doesNotMatch(compose, /:latest\b/);
  assert.doesNotMatch(dnsDockerfile, /:latest\b/);
});

test('browser pin is a multi-architecture index with amd64 and arm64 children', () => {
  const browser = images.images.browser;
  assert.equal(browser.mediaType, 'application/vnd.oci.image.index.v1+json');
  assert.equal(images.updatePolicy.platformChildDigestAllowedForBrowserPin, false);
  assert.ok(browser.expectedPlatforms.includes('linux/amd64'));
  assert.ok(browser.expectedPlatforms.includes('linux/arm64'));
  assert.match(browser.childDigests['linux/amd64'], /^sha256:[a-f0-9]{64}$/);
  assert.match(browser.childDigests['linux/arm64'], /^sha256:[a-f0-9]{64}$/);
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
