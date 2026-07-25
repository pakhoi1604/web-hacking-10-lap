// Defense contract for lab09 CP3.
//
// Static checks (always) pin the MECHANISM, not keyword presence: patched Envoy,
// RBAC default-deny (ALLOW + empty policy), access log with response-code-details,
// and config B's allow_connect:false. Runtime checks (LAB09_RUNTIME=1 AND
// LAB09_STACK=secure, secure stack up) prove the SAME attacker is now refused and
// that RBAC is the reason (positive log proof). Signals are the ones recorded in
// Phase 1: deny = :status 403; access-log details = rbac_access_denied_matched_policy[none].
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const defenseDir = path.join(root, 'defense');
const read = (p) => fs.readFileSync(path.join(defenseDir, p), 'utf8');
const secureCfg = read('envoy.secure.yaml');
const strictCfg = read('envoy.secure-strict.yaml');
const dockerfile = read('Dockerfile');

// ------------------------------------------------------------------ static
test('defense image is a patched Envoy (>= v1.34.13, CVE-2026-26308 fix)', () => {
  const m = dockerfile.match(/envoyproxy\/envoy:v(\d+)\.(\d+)\.(\d+)/);
  assert.ok(m, 'no pinned envoyproxy/envoy:vX.Y.Z tag in defense/Dockerfile');
  const [maj, min, pat] = m.slice(1).map(Number);
  const ge = maj > 1 || (maj === 1 && (min > 34 || (min === 34 && pat >= 13)));
  assert.ok(ge, `Envoy ${m[1]}.${m[2]}.${m[3]} < 1.34.13 — RBAC bypass CVE unpatched`);
  assert.match(dockerfile, /@sha256:[0-9a-f]{64}/); // pinned by digest
});

test('config A enforces RBAC default-deny (ALLOW action + empty policy), before DFP', () => {
  // Mechanism, not keyword: ALLOW + no policies => nothing permitted => deny-all.
  assert.match(secureCfg, /filters\.http\.rbac\.v3\.RBAC/);
  assert.match(secureCfg, /action:\s*ALLOW/);
  assert.match(secureCfg, /policies:\s*\{\s*\}/); // empty => default-deny
  // rbac must sit before the dynamic_forward_proxy filter in the chain.
  const rbacAt = secureCfg.indexOf('filters.http.rbac');
  const dfpAt = secureCfg.indexOf('filters.http.dynamic_forward_proxy');
  assert.ok(rbacAt !== -1 && dfpAt !== -1 && rbacAt < dfpAt, 'rbac must precede dfp');
});

test('config A logs the deny reason (access_log with RESPONSE_CODE_DETAILS)', () => {
  assert.match(secureCfg, /access_loggers\.stream\.v3\.StdoutAccessLog/);
  assert.match(secureCfg, /%RESPONSE_CODE_DETAILS%/);
});

test('config A keeps HTTP/2 + allow_connect (boundary is the deny, not a dead codec)', () => {
  assert.match(secureCfg, /codec_type:\s*HTTP2/);
  assert.match(secureCfg, /allow_connect:\s*true/);
});

test('config B is the root-cause posture (allow_connect: false)', () => {
  assert.match(strictCfg, /allow_connect:\s*false/);
});

// ------------------------------------------------------------------ runtime
const runtime = process.env.LAB09_RUNTIME === '1';
const secure = process.env.LAB09_STACK === 'secure';
const skip = !runtime || !secure; // these assert the DEFENSE, so need the secure stack
const files = ['-f', 'docker-compose.yml', '-f', 'docker-compose.secure.yml'];
const dc = (args, opts = {}) =>
  execFileSync('docker', ['compose', ...files, ...args], { cwd: root, encoding: 'utf8', ...opts });
// client-solution exits non-zero on a refused CONNECT; capture stdout from the throw
// instead of relying on it (a naive assert.doesNotMatch would "pass" via the throw).
const runAttacker = (mode, extra = []) => {
  try {
    return dc(['exec', '-T', 'attacker', 'client-solution', '-mode', mode, ...extra]);
  } catch (e) {
    return `${e.stdout || ''}${e.stderr || ''}`;
  }
};

test('secure: tunnel to internal-a is REFUSED — no flag', { skip }, () => {
  const out = runAttacker('tunnel', ['-target', 'internal-a:80']);
  assert.doesNotMatch(out, /LAB09\{/);
  assert.match(out, /status 403/); // the deny signal recorded in Phase 1
});

test('secure: access log proves RBAC (not a broken proxy) refused it', { skip }, () => {
  runAttacker('tunnel', ['-target', 'internal-a:80']); // generate the log line
  // --since scopes to THIS run's line, so a stale line from an earlier run in the
  // same proxy-container lifetime cannot satisfy the assert while the current call
  // silently failed to emit one.
  const logs = dc(['logs', '--since', '10s', 'proxy']);
  assert.match(logs, /method=CONNECT authority=internal-a:80 code=403/);
  assert.match(logs, /rbac_access_denied/); // RESPONSE_CODE_DETAILS positive proof
});

test('secure: scan shows no open port (destination denied)', { skip }, () => {
  const out = runAttacker('scan');
  assert.doesNotMatch(out, /internal-a:80\s+open/);
  // Positive signal too: a thrown exec (stack down / missing binary) would satisfy
  // doesNotMatch vacuously, so require the recorded deny (closed status 403).
  assert.match(out, /internal-a:80\s+closed\s+status 403/);
});

test('secure: codec-alive control — proxy still speaks h2c (deny is a destination decision)', { skip }, () => {
  const out = runAttacker('scan');
  assert.match(out, /MAX_CONCURRENT_STREAMS=2/); // SETTINGS handshake still succeeds
});

test('secure: proxy loaded the defense config (/ready = LIVE)', { skip }, () => {
  assert.match(dc(['exec', '-T', 'proxy', 'curl', '-s', 'http://127.0.0.1:9901/ready']), /LIVE/);
});
