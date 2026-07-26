// Static contract: compose topology + isolation. The executor + registry live on
// an internal (no-egress) network; only the validator publishes a 127.0.0.1 port;
// the secure overlay swaps both services to the defense/ builds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const labRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(labRoot, p), 'utf8');

test('base compose defines both services and the internal network', () => {
  const c = read('docker-compose.yml');
  assert.match(c, /validator-a:/);
  assert.match(c, /executor-b:/);
  assert.match(c, /lab10_internal:/);
  assert.match(c, /internal:\s*true/, 'isolated network is internal: true (no Internet)');
});

test('skeleton: both services build from victim/ (validator-a + executor-b)', () => {
  const c = read('docker-compose.yml');
  assert.match(c, /build:\s*\.\/victim\/validator-a/);
  assert.match(c, /build:\s*\.\/victim\/executor-b/);
});

test('only the validator publishes a port, and only on 127.0.0.1', () => {
  const c = read('docker-compose.yml');
  const ports = [...c.matchAll(/-\s*"([^"]+:\d+:\d+)"/g)].map((m) => m[1]);
  assert.ok(ports.length >= 1, 'at least one published port');
  for (const p of ports) assert.match(p, /^127\.0\.0\.1:/, `port ${p} bound to loopback only`);
  // The executor-b SERVICE block (2-space indented header) must publish no port.
  const start = c.search(/^ {2}executor-b:/m);
  assert.ok(start >= 0, 'executor-b service block found');
  const rest = c.slice(start + 1);
  const next = rest.search(/^ {2}\S/m); // next top-level key (service or `volumes:`)
  const execBlock = next >= 0 ? rest.slice(0, next) : rest;
  assert.doesNotMatch(execBlock, /^\s*ports:/m, 'executor-b publishes no host port');
});

test('secure overlay swaps both services to defense/ builds', () => {
  const s = read('docker-compose.secure.yml');
  assert.match(s, /build:\s*\.\/defense\/validator-a/);
  assert.match(s, /build:\s*\.\/defense\/executor-b/);
});

test('defense executor has no YAML parser in the request path', () => {
  const app = read('defense/executor-b/app.rb');
  // Ignore comments; assert no actual require of a YAML parser and no Psych call.
  const code = app.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  assert.doesNotMatch(code, /require\s+['"](psych|yaml)['"]/i, 'no require of Psych/YAML');
  assert.doesNotMatch(code, /Psych\./, 'no Psych.* call in secure executor');
  assert.match(code, /apply-dto/, 'consumes JSON DTO');
});
