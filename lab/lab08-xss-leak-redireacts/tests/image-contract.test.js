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

  assert.match(compose, /linuxserver\/chromium:version-cfb96b07@sha256:1de241edc4de970d4f0698e3407eedea65628d7222c291a098178f7185081207/);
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
  assert.equal(browser.childDigests['linux/amd64'], 'sha256:a783c12f991903d42f6953d6599315af74b214a279088616932d082154736ae8');
  assert.equal(browser.childDigests['linux/arm64'], 'sha256:ae7bbb7add74f3388a0d056e02cfc6e6f2bdf372e38303373eb92ad70d18a405');
  assert.equal(compose.includes(browser.reference), true);
});

test('browser runtime evidence is pinned to the pre-mitigation Chromium ceiling', () => {
  const browser = images.images.browser;
  const major = Number.parseInt(browser.chromiumVersion.value.match(/^Chromium (\d+)\./)[1], 10);
  assert.equal(browser.chromiumVersion.status, 'verified');
  assert.equal(browser.chromiumVersion.qualifiedPlatform, 'linux/amd64');
  assert.deepEqual(browser.chromiumVersion.unqualifiedPlatforms, ['linux/arm64']);
  assert.ok(major <= 138);
  assert.equal(browser.chromiumVersion.value, 'Chromium 138.0.7204.168 built on Debian GNU/Linux 12 (bookworm)');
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
