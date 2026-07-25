// Behavioural grader for the attacker exercise.
//
// The student completes the six blocks in attacker/attack.go; this proves the
// completed attack actually works by running the reference build
// (`client-solution`, compiled with -tags solution) against the live stack. To
// grade a student's own build, swap `client-solution` for `client` — a finished
// attack.go must produce the same results; an unfinished one panics.
//
// Runtime only: needs an up stack (`./script.sh up`) and LAB09_RUNTIME=1. Static
// runs skip so `npm test` stays fast and Docker-free.
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const runtime = process.env.LAB09_RUNTIME === '1';
// These tests assert the attack SUCCEEDS, so they need the insecure stack. On the
// secure stack (LAB09_STACK=secure) the defense refuses everything — skip here and
// let tests/defense-contract.test.js assert the deny instead (they never both run
// against one stack). See docs/CP3.md.
const insecureOnly = !runtime || process.env.LAB09_STACK === 'secure';
const dc = (args, opts = {}) =>
  execFileSync('docker', ['compose', ...args], { cwd: root, encoding: 'utf8', ...opts });

// Which binary to grade: default the reference build; override to grade a
// student build, e.g. LAB09_CLIENT=client npm test.
const client = process.env.LAB09_CLIENT || 'client-solution';
const run = (mode, extra = []) =>
  dc(['exec', '-T', 'attacker', client, '-mode', mode, ...extra]);

test('grader: scan classifies the open port and the refused ports', { skip: insecureOnly }, () => {
  const out = run('scan');
  assert.match(out, /MAX_CONCURRENT_STREAMS=2/); // handshake read the cap
  assert.match(out, /internal-a:80\s+open\s+status 200/); // listener -> open
  assert.match(out, /internal-a:9999\s+closed\s+status 503/); // no listener -> closed
});

test('grader: tunnel reaches internal-a and returns the flag', { skip: insecureOnly }, () => {
  const out = run('tunnel', ['-target', 'internal-a:80']);
  assert.match(out, /LAB09\{[^}]+\}/);
});

test('grader: burst > cap trips the throttled branch (connection teardown)', { skip: insecureOnly }, () => {
  const out = run('throttle');
  assert.match(out, /throttled/);
  assert.match(out, /exceeded MAX_CONCURRENT_STREAMS|torn down/);
});

// Proves the grader measures real behaviour, not just "a binary ran": the
// unfinished student build (`client`, with TODO panics) must FAIL scan. When a
// student completes attack.go this test starts failing — grade them with
// LAB09_CLIENT=client and expect all four grader tests to pass instead.
test('grader: unfinished skeleton (client) fails until the blocks are written',
  { skip: !runtime }, () => {
    assert.throws(() => dc(['exec', '-T', 'attacker', 'client', '-mode', 'scan']));
  });
