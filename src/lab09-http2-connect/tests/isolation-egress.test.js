// Isolation + insecure-invariant contract for lab09.
//
// Static checks always run (fast, no Docker). Runtime egress/tunnel checks run
// only with LAB09_RUNTIME=1 against an already-up stack (`./script.sh up`).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const compose = fs.readFileSync(path.join(root, 'docker-compose.yml'), 'utf8');
const envoy = fs.readFileSync(path.join(root, 'victim', 'envoy.insecure.yaml'), 'utf8');

// ---------------------------------------------------------------- static: net
test('internal network is isolated (internal: true) with fixed subnets', () => {
  assert.match(compose, /internal:\n {4}internal:\s*true/);
  assert.match(compose, /subnet:\s*172\.28\.243\.0\/24/); // edge
  assert.match(compose, /subnet:\s*172\.28\.244\.0\/24/); // internal
});

test('internal-a lives only on the internal network', () => {
  const block = serviceBlock('internal-a');
  assert.match(block, /internal:\n\s*ipv4_address:\s*172\.28\.244\.20/);
  assert.doesNotMatch(block, /edge:/);
  assert.doesNotMatch(block, /\n\s*ports:/); // nothing published
});

test('attacker lives only on the edge network (no direct internal route)', () => {
  const block = serviceBlock('attacker');
  assert.match(block, /edge:\n\s*ipv4_address:\s*172\.28\.243\.20/);
  assert.doesNotMatch(block, /172\.28\.244\./);
});

test('attacker web terminal (ttyd) is published loopback-only', () => {
  const block = serviceBlock('attacker');
  // A web terminal is a remote shell: it must bind 127.0.0.1 and nothing wider.
  assert.match(block, /ports:\n\s*-\s*"127\.0\.0\.1:7681:7681"/);
  assert.doesNotMatch(block, /0\.0\.0\.0:7681/);
  assert.doesNotMatch(block, /-\s*"7681:7681"/); // no host-wide publish
});

test('attacker mounts the capture read-only for in-terminal tshark', () => {
  assert.match(serviceBlock('attacker'), /\.\/capture:\/out:ro/);
});

test('observer shares the proxy net namespace (not a peer that sees nothing)', () => {
  const block = serviceBlock('observer');
  assert.match(block, /network_mode:\s*"service:proxy"/);
  assert.doesNotMatch(block, /\n\s*networks:/);
});

test('proxy pins edge as eth0 so the observer captures the h2c flow', () => {
  const block = serviceBlock('proxy');
  assert.match(block, /edge:\n\s*ipv4_address:[^\n]+\n\s*priority:\s*100/);
});

// ------------------------------------------------------ static: insecure knobs
test('Envoy config carries all five vulnerability conditions', () => {
  assert.match(envoy, /codec_type:\s*HTTP2/); // #1
  assert.match(envoy, /allow_connect:\s*true/); // #2
  assert.match(envoy, /connect_matcher:\s*\{\}/); // #3
  assert.match(envoy, /dynamic_forward_proxy/); // #3
});

test('throttle branch is reachable: max_concurrent_streams pinned to 2', () => {
  assert.match(envoy, /max_concurrent_streams:\s*2/);
});

test('http_filters is a single list, dfp before router (blog duplicate-key fixed)', () => {
  const count = (envoy.match(/^\s*http_filters:/gm) || []).length;
  assert.equal(count, 1, 'http_filters must appear exactly once');
  assert.ok(
    envoy.indexOf('dynamic_forward_proxy.v3.FilterConfig') <
      envoy.indexOf('router.v3.Router'),
    'dynamic_forward_proxy filter must come before router',
  );
});

test('no defense present (this is the insecure phase)', () => {
  // Strip comments/prose first — words like "allowlist" appear in explanatory
  // comments. Assert on actual Envoy defense config tokens only.
  const cfg = envoy
    .split('\n')
    .filter((l) => !l.trimStart().startsWith('#'))
    .join('\n');
  assert.doesNotMatch(cfg, /filters\.http\.rbac|\.rbac\.v3|cidr_ranges|not_header|direct_response/i);
});

// -------------------------------------------------------------------- runtime
const runtime = process.env.LAB09_RUNTIME === '1';
const dc = (args, opts = {}) =>
  execFileSync('docker', ['compose', ...args], { cwd: root, encoding: 'utf8', ...opts });

test('runtime: internal-a has no Internet/host egress', { skip: !runtime }, () => {
  // internal-a is on internal: true -> outbound connect must fail fast.
  assert.throws(() =>
    dc(['exec', '-T', 'internal-a', 'wget', '-qT', '3', '-O-', 'http://1.1.1.1/']),
  );
});

test('runtime: attacker cannot reach internal-a directly (only via proxy)', { skip: !runtime }, () => {
  assert.throws(() =>
    dc(['exec', '-T', 'attacker', 'curl', '-sf', '--max-time', '4', 'http://internal-a/']),
  );
});

test('runtime: proxy loaded its config (admin /ready = LIVE)', { skip: !runtime }, () => {
  const out = dc(['exec', '-T', 'proxy', 'curl', '-s', 'http://127.0.0.1:9901/ready']);
  assert.match(out, /LIVE/);
});

test('runtime: attacker terminal has client + tshark + ttyd', { skip: !runtime }, () => {
  const out = dc(['exec', '-T', 'attacker', 'sh', '-c',
    'command -v client && command -v tshark && command -v ttyd']);
  assert.match(out, /client/);
  assert.match(out, /tshark/);
  assert.match(out, /ttyd/);
});

function serviceBlock(name) {
  const lines = compose.split('\n');
  const start = lines.findIndex((l) => l === `  ${name}:`);
  assert.notEqual(start, -1, `missing ${name} service`);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^  [a-z][a-z-]*:$/.test(line) || line === 'networks:') break;
    body.push(line);
  }
  return body.join('\n');
}
