// M3 regression gate: one-command before/after differential proof for lab10.
//
// Drives the SAME reference witness (corpus/tagged.yaml) against each stack via
// the attacker-visible oracle (POST /submit -> GET /jobs/{id} profile):
//   - INSECURE stack must reach PARENT_APPLIED (Go blind, Ruby decodes !binary).
//   - SECURE   stack must reach DEFAULT_APPLIED (parse-once DTO; no YAML reparse).
// Also records A's ground-truth parse (GROUND_TRUTH=1, /debug/parse) showing the
// validator is blind to `parent` for the witness. Writes
// evidence/regression/summary.json and exits 0 (differential confirmed both
// directions) / 1 (any expectation failed). Restores the insecure stack on exit.

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:5010';
const BASE_FILES = ['-f', 'docker-compose.yml'];
const SECURE_FILES = ['-f', 'docker-compose.yml', '-f', 'docker-compose.secure.yml'];
const ENV = { ...process.env, GROUND_TRUTH: '1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// run() never throws: capture stdout/stderr/code.
async function run(command, args, opts = {}) {
  return execFileAsync(command, args, { cwd: labRoot, encoding: 'utf8', ...opts }).then(
    ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
    (error) => ({ code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' })
  );
}
const compose = (files, ...args) => run('docker', ['compose', ...files, ...args], { env: ENV });

async function freshStack(files) {
  await run('docker', ['compose', ...BASE_FILES, 'down', '--remove-orphans']);
  await compose(files, 'up', '-d', '--build');
}

async function waitReady(timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/healthz`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await sleep(1000);
  }
  return false;
}

// Submit a corpus file and resolve the oracle result via the public job profile.
async function oracle(file) {
  const body = await readFile(join(labRoot, 'corpus', file), 'utf8');
  const submit = await fetch(`${BASE}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-yaml' },
    body
  });
  const submitJson = await submit.json().catch(() => ({}));
  if (submit.status === 403) return { status: 403, result: submitJson.result || 'POLICY_DENIED' };
  if (submit.status === 400) return { status: 400, result: submitJson.result || 'INVALID_DOCUMENT' };
  const jobId = submitJson.job_id;
  if (!jobId) return { status: submit.status, result: 'NO_JOB' };
  const job = await (await fetch(`${BASE}/jobs/${jobId}`)).json();
  return { status: submit.status, result: job.result, profile: job.profile };
}

// A's ground-truth parse for the witness (validator must be blind to `parent`).
async function validatorGroundTruth(file) {
  const body = await readFile(join(labRoot, 'corpus', file), 'utf8');
  try {
    const r = await fetch(`${BASE}/debug/parse`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-yaml' }, body
    });
    return await r.json();
  } catch (e) {
    return { error: String(e) };
  }
}

async function main() {
  const summary = { lab: 'lab10-parser-differentials', witness: 'corpus/tagged.yaml', checks: [] };

  // ---- INSECURE ----
  await freshStack(BASE_FILES);
  const insecureReady = await waitReady();
  const insTagged = insecureReady ? await oracle('tagged.yaml') : { result: 'STACK_DOWN' };
  const insBenign = insecureReady ? await oracle('benign.yaml') : { result: 'STACK_DOWN' };
  const insExplicit = insecureReady ? await oracle('explicit.yaml') : { result: 'STACK_DOWN' };
  const aParse = insecureReady ? await validatorGroundTruth('tagged.yaml') : {};
  summary.insecure = { tagged: insTagged, benign: insBenign, explicit: insExplicit, validatorParse: aParse };

  // ---- SECURE ----
  await freshStack(SECURE_FILES);
  const secureReady = await waitReady();
  const secTagged = secureReady ? await oracle('tagged.yaml') : { result: 'STACK_DOWN' };
  const secBenign = secureReady ? await oracle('benign.yaml') : { result: 'STACK_DOWN' };
  summary.secure = { tagged: secTagged, benign: secBenign };

  // ---- expectations ----
  const checks = [
    ['insecure tagged -> PARENT_APPLIED', insTagged.result === 'PARENT_APPLIED'],
    ['insecure benign -> DEFAULT_APPLIED', insBenign.result === 'DEFAULT_APPLIED'],
    ['insecure explicit -> POLICY_DENIED (403)', insExplicit.status === 403],
    ['validator A blind to parent for witness', aParse && aParse.hasParent === false],
    ['secure tagged -> DEFAULT_APPLIED (differential closed)', secTagged.result === 'DEFAULT_APPLIED'],
    ['secure benign -> DEFAULT_APPLIED (baseline preserved)', secBenign.result === 'DEFAULT_APPLIED']
  ];
  summary.checks = checks.map(([name, pass]) => ({ name, pass }));
  summary.differentialConfirmed =
    insTagged.result === 'PARENT_APPLIED' && secTagged.result === 'DEFAULT_APPLIED';
  summary.allPassed = checks.every(([, p]) => p);
  summary.timestamp = process.env.SUMMARY_TIMESTAMP || null; // stamped by script.sh

  await mkdir(join(labRoot, 'evidence', 'regression'), { recursive: true });
  await writeFile(
    join(labRoot, 'evidence', 'regression', 'summary.json'),
    JSON.stringify(summary, null, 2) + '\n'
  );

  // restore the insecure default stack
  await freshStack(BASE_FILES);

  for (const c of summary.checks) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name}`);
  console.log(`\nDifferential confirmed: ${summary.differentialConfirmed}`);
  process.exit(summary.allPassed ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
