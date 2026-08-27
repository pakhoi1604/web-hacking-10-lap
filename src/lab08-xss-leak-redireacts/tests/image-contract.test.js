const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');
const dnsDockerfile = fs.readFileSync(path.join(root, 'infra', 'dns', 'Dockerfile'), 'utf8');
const novncDockerfile = fs.readFileSync(path.join(root, 'infra', 'novnc', 'Dockerfile'), 'utf8');
const novncStart = fs.readFileSync(path.join(root, 'infra', 'novnc', 'start.sh'), 'utf8');
const browserReference = 'linuxserver/chromium:version-cfb96b07@sha256:1de241edc4de970d4f0698e3407eedea65628d7222c291a098178f7185081207';

function assertPinned(ref) {
  assert.match(ref, /:[^@\s]+@sha256:[a-f0-9]{64}$/);
  assert.doesNotMatch(ref, /:latest@/);
}

test('production image references are version and digest pinned', () => {
  assertPinned(browserReference);
  assert.match(novncDockerfile, new RegExp(`FROM ${browserReference}`));
  assert.match(dnsDockerfile, /coredns\/coredns:1\.12\.0@sha256:[a-f0-9]{64}/);
  assert.doesNotMatch(compose, /:latest\b/);
  assert.doesNotMatch(novncDockerfile, /:latest\b/);
  assert.doesNotMatch(dnsDockerfile, /:latest\b/);
});

test('browser service keeps the portable container constraints', () => {
  assert.match(compose, /shm_size:\s*2gb/);
  assert.match(compose, /host_ip:\s*127\.0\.0\.1/);
  assert.match(compose, /target:\s*6080/);
  assert.match(compose, /published:\s*"3001"/);
  assert.match(compose, /internal:\s*true/);
  assert.doesNotMatch(compose, /privileged:\s*true/);
  assert.doesNotMatch(compose, /network_mode:\s*host/);
  assert.doesNotMatch(compose, /\/var\/run\/docker\.sock/);
  assert.doesNotMatch(compose, /devices:/);
});

test('noVNC wrapper inherits Chromium M138 and does not install a browser package', () => {
  assert.match(novncDockerfile, /RUN chromium --version \| grep -F "Chromium 138\.0\.7204\.168"/);
  const installBlocks = [...novncDockerfile.matchAll(/apt-get install[\s\S]*?&& rm -rf/g)]
    .map((match) => match[0])
    .join('\n');
  assert.doesNotMatch(installBlocks, /\b(?:chromium|chromium-browser|google-chrome)\b/);
});

test('start script has only approved Lab08 startup controls', () => {
  assert.match(compose, /START_URL:\s*http:\/\/auth\.victim\.test\/lab/);
  assert.match(novncStart, /--user-data-dir=\/tmp\/lab08-chromium-profile/);
  assert.match(novncStart, /--disable-quic/);
  assert.match(novncStart, /--no-first-run/);
  assert.match(novncStart, /--disable-background-networking/);
  assert.match(novncStart, /--disable-component-update/);
  assert.match(novncStart, /--new-window "\$START_URL"/);

  for (const forbidden of [
    '--disable-popup-blocking',
    '--host-resolver-rules',
    '--proxy-server',
    '--load-extension',
    '--disable-features=CalculateNativeWinOcclusion',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling'
  ]) {
    assert.equal(novncStart.includes(forbidden), false, forbidden);
  }
});
