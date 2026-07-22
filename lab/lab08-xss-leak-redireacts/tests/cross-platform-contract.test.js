const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const images = require('../contracts/images.json');
const lab = require('../contracts/lab.json');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

test('student workflow needs only Docker Compose and loopback GUI URL', () => {
  const docs = [
    read('README.md'),
    read('guide.md'),
    read('setup-lab-env.md'),
    read('setup-lap-env.md')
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

test('result taxonomy distinguishes fixture success from oracle success', () => {
  const guide = read('guide.md');
  const report = read('report.md');
  const allowed = [
    'FIXTURE_START_FAILED',
    'BROWSER_IMAGE_UNSUPPORTED_ON_PLATFORM',
    'POPUP_PRECONDITION_FAILED',
    'UPSTREAM_POC_COMPLETED',
    'UPSTREAM_FIXED_THRESHOLD_FAILED',
    'UPSTREAM_POC_BEHAVIOR_REPRODUCED'
  ];

  for (const label of allowed.slice(3)) {
    assert.match(`${guide}\n${report}`, new RegExp(label));
  }
  assert.doesNotMatch(report, /failed fixed-threshold.*success/i);
});

test('image manifest captures digest, platforms, and Chromium version evidence', () => {
  const browser = images.images.browser;
  assert.match(browser.reference, /^linuxserver\/chromium:.+@sha256:[a-f0-9]{64}$/);
  assert.deepEqual(browser.expectedPlatforms, ['linux/amd64', 'linux/arm64']);
  assert.equal(browser.chromiumVersion.status, 'verified');
  assert.match(browser.chromiumVersion.value, /^Chromium 138\.0\.7204\.168/);
  assert.ok(Number.parseInt(browser.chromiumVersion.value.match(/^Chromium (\d+)\./)[1], 10) <= 138);
  assert.equal(images.registryEvidence.trackingIssue, 'https://issues.chromium.org/issues/415691664');
  assert.equal(images.registryEvidence.changeUrl, 'https://chromium-review.googlesource.com/c/chromium/src/+/6647567');
});

test('contract keeps only browser on the host-facing GUI boundary', () => {
  assert.deepEqual(lab.contracts.services.networks.gui.attachedServices, ['browser']);
  assert.equal(lab.contracts.services.networks.lab.internal, true);
  assert.equal(lab.contracts.services.networks.gui.internal, false);
});

test('artifact manifest example records failed runs immutably', () => {
  const manifest = JSON.parse(read('results/manifest.example.json'));
  assert.equal(manifest.schemaVersion, 1);
  assert.match(manifest.image.browser, /@sha256:[a-f0-9]{64}$/);
  assert.equal(manifest.image.trackingIssue, 'https://issues.chromium.org/issues/415691664');
  assert.equal(manifest.image.changeUrl, 'https://chromium-review.googlesource.com/c/chromium/src/+/6647567');
  assert.ok(manifest.fixture.services.includes('browser'));
  assert.match(manifest.notes, /Record failed runs/);
});

test('cross-platform evidence does not overclaim unsupported hosts', () => {
  const index = read('results/cross-platform/README.md');
  const smoke = read('results/cross-platform/archlinux-amd64-dev/smoke.md');
  const manifest = JSON.parse(read('results/cross-platform/archlinux-amd64-dev/manifest.json'));

  assert.equal(manifest.supportedPlatformPass, false);
  assert.equal(manifest.image.architectureOverrideUsed, false);
  assert.equal(manifest.image.emulationAccepted, false);
  assert.match(index, /Windows 11 amd64 \| Pending external run \| Not claimed/);
  assert.match(index, /macOS Apple Silicon arm64 \| Pending external run \| Not claimed/);
  assert.match(smoke, /303 Location: \/lab/);
  assert.match(smoke, /does not claim holder-pool occupancy or redirect-host oracle reproduction/);
});
