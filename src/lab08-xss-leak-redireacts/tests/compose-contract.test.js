const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const compose = fs.readFileSync(path.join(__dirname, '..', 'docker-compose.yml'), 'utf8');

function serviceBlock(name) {
  const lines = compose.split('\n');
  const start = lines.findIndex((line) => line === `  ${name}:`);
  assert.notEqual(start, -1, `missing ${name} service`);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^  [a-z][a-z-]*:$/.test(line) || line === 'networks:') {
      break;
    }
    body.push(line);
  }
  return `${body.join('\n')}\n`;
}

test('compose declares exactly the four approved services', () => {
  const serviceSection = compose.match(/services:\n(?<body>[\s\S]+?)\nnetworks:/).groups.body;
  const services = [...serviceSection.matchAll(/^  ([a-z][a-z-]*):$/gm)].map((match) => match[1]).sort();
  assert.deepEqual(services, ['attacker', 'browser', 'dns', 'victim']);
});

test('fixed internal subnet and service IP contract are configured', () => {
  assert.match(compose, /internal:\s*true/);
  assert.match(compose, /lab08-gui:\s*\{\}/);
  assert.match(compose, /subnet:\s*172\.28\.240\.0\/24/);
  assert.match(serviceBlock('attacker'), /ipv4_address:\s*172\.28\.240\.10/);
  assert.match(serviceBlock('victim'), /ipv4_address:\s*172\.28\.240\.20/);
  assert.match(serviceBlock('browser'), /ipv4_address:\s*172\.28\.240\.30/);
  assert.match(serviceBlock('dns'), /ipv4_address:\s*172\.28\.240\.53/);
});

test('only browser publishes loopback GUI port 3001', () => {
  const browser = serviceBlock('browser');
  assert.match(browser, /build:\s*\.\/infra\/novnc/);
  assert.match(browser, /target:\s*6080/);
  assert.match(browser, /published:\s*"3001"/);
  assert.match(browser, /host_ip:\s*127\.0\.0\.1/);
  assert.match(browser, /lab08-gui:\s*\{\}/);
  assert.doesNotMatch(browser, /target:\s*5900/);
  for (const service of ['victim', 'attacker', 'dns']) {
    assert.doesNotMatch(serviceBlock(service), /\n    ports:/, service);
    assert.doesNotMatch(serviceBlock(service), /lab08-gui/);
  }
});

test('browser waits for healthy internal dependencies and uses internal DNS', () => {
  const browser = serviceBlock('browser');
  assert.match(browser, /dns:\n      - 172\.28\.240\.53/);
  assert.match(compose, /START_URL:\s*http:\/\/auth\.victim\.test\/lab/);
  assert.match(compose, /GEOMETRY:\s*1600x900/);
  assert.match(browser, /dns:\n        condition:\s*service_healthy/);
  assert.match(browser, /victim:\n        condition:\s*service_healthy/);
  assert.match(browser, /attacker:\n        condition:\s*service_healthy/);
});

test('prohibited compose infrastructure keys are absent', () => {
  assert.doesNotMatch(compose, /network_mode:\s*host/);
  assert.doesNotMatch(compose, /extra_hosts:/);
  assert.doesNotMatch(compose, /privileged:\s*true/);
  assert.doesNotMatch(compose, /devices:/);
  assert.doesNotMatch(compose, /docker-compose\.secure/);
  assert.doesNotMatch(serviceBlock('browser'), /image:/);
  assert.doesNotMatch(serviceBlock('browser'), /volumes:/);
});
