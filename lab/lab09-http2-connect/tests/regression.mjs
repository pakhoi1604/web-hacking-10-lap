// M3 regression gate: one-command before/after differential proof for lab09.
//
// Runs the SAME reference attacker (client-solution) against each stack and
// asserts the expected verdict: the insecure (vulnerable) stack must reproduce the
// SSRF (flag + open port); the patched stacks must refuse it — config A by RBAC
// policy (positive `rbac_access_denied` log proof, codec still alive), config B by
// disabling CONNECT at the codec. Verdicts come from output/log SIGNALS, never the
// attacker exit code (a refused CONNECT exits non-zero by design — the lab07 lesson).
//
// Writes evidence/regression/summary.json and exits 0 (all pass) / 1 (any fail).
// Restores the insecure default stack on the way out.

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// run() never throws: a refused CONNECT (patched rows) exits non-zero on purpose,
// so we capture stdout/stderr/code and read the verdict from the SIGNALS instead.
async function run(command, args) {
  return execFileAsync(command, args, { cwd: labRoot, encoding: 'utf8' }).then(
    ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
    (error) => ({ code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' })
  );
}

const compose = (files, ...args) => run('docker', ['compose', ...files, ...args]);

async function composeDown() {
  // Bare base file: the whole project (fixed container_name) is torn down whatever
  // overlay was up, so the next row starts from a clean proxy.
  await run('docker', ['compose', 'down']);
}

async function waitReady(files) {
  for (let i = 0; i < 20; i++) {
    const r = await compose(files, 'exec', '-T', 'proxy', 'curl', '-sf', 'http://127.0.0.1:9901/ready');
    if (/LIVE/.test(r.stdout)) return true;
    await new Promise((res) => setTimeout(res, 2000));
  }
  throw new Error('proxy did not report /ready = LIVE');
}

async function freshStack(files) {
  await composeDown();
  await compose(files, 'up', '-d', '--build');
  await waitReady(files);
}

// Drive the reference attacker inside the running attacker container. The client
// prints the flag/table to stdout but reports a refused CONNECT via stderr
// (fatal), so signal checks read the COMBINED output.
const attack = (files, mode, extra = []) =>
  compose(files, 'exec', '-T', 'attacker', 'client-solution', '-mode', mode, ...extra)
    .then((r) => ({ ...r, out: `${r.stdout}${r.stderr}` }));

// Fresh container per row -> the proxy log holds only this row's requests.
const proxyLog = (files) => compose(files, 'logs', 'proxy').then((r) => `${r.stdout}${r.stderr}`);

// Pull the pinned Envoy digest out of a Dockerfile for env-pin traceability.
async function envoyPin(file) {
  const text = await readFile(join(labRoot, file), 'utf8');
  const m = text.match(/envoyproxy\/envoy:(v[\d.]+@sha256:[0-9a-f]{64})/);
  return m ? m[1] : 'unknown';
}

const BASE = ['-f', 'docker-compose.yml'];
const SECURE = [...BASE, '-f', 'docker-compose.secure.yml'];
const STRICT = [...SECURE, '-f', 'docker-compose.secure-strict.yml'];

// Each row: bring the stack up fresh, drive the attacker, extract signals, and
// compare against `expect`. `observe` returns the observed signal object.
const matrix = [
  {
    label: 'vulnerable',
    stack: 'insecure (victim)',
    files: BASE,
    expect: { flag: true, scanOpen: true },
    async observe(files) {
      const tunnel = await attack(files, 'tunnel', ['-target', 'internal-a:80']);
      const scan = await attack(files, 'scan');
      return {
        flag: /LAB09\{/.test(tunnel.out),
        scanOpen: /internal-a:80\s+open/.test(scan.out)
      };
    }
  },
  {
    label: 'patched',
    stack: 'secure config A (RBAC default-deny)',
    files: SECURE,
    expect: { flag: false, rbacDenied: true, scanOpen: false, codecAlive: true },
    async observe(files) {
      const tunnel = await attack(files, 'tunnel', ['-target', 'internal-a:80']);
      const scan = await attack(files, 'scan');
      const log = await proxyLog(files);
      return {
        flag: /LAB09\{/.test(tunnel.out),
        // positive proof: RBAC policy (not a broken proxy) refused this authority
        rbacDenied: /rbac_access_denied/.test(log) && /authority=internal-a:80/.test(log),
        scanOpen: /internal-a:80\s+open/.test(scan.out),
        codecAlive: /MAX_CONCURRENT_STREAMS=2/.test(scan.out)
      };
    }
  },
  {
    label: 'patched-strict',
    stack: 'secure config B (allow_connect:false)',
    files: STRICT,
    expect: { flag: false, connectRejected: true, codecDisabled: true },
    async observe(files) {
      const tunnel = await attack(files, 'tunnel', ['-target', 'internal-a:80']);
      const log = await proxyLog(files);
      return {
        flag: /LAB09\{/.test(tunnel.out),
        connectRejected: /status 403/.test(tunnel.out),
        // config-B specific: the strict access-log prefix is present AND there is no
        // RBAC path — proves the allow_connect:false posture actually loaded, not a
        // silent fallback to config A (which also 403s but logs rbac_access_denied).
        codecDisabled: /lab09-strict/.test(log) && !/rbac_access_denied/.test(log)
      };
    }
  }
];

function verdict(expect, observed) {
  return Object.keys(expect).every((k) => observed[k] === expect[k]);
}

async function main() {
  const outDir = join(labRoot, 'evidence', 'regression');
  const outFile = join(outDir, 'summary.json');
  // On any error the summary reflects the FAILED run (never a stale pass:true), and
  // the finally block always restores the insecure default stack.
  let summary = { timestamp: new Date().toISOString(), pass: false, error: 'did not complete' };
  try {
    const rows = [];
    for (const row of matrix) {
      process.stdout.write(`\n# ${row.label} — ${row.stack}\n`);
      await freshStack(row.files);
      const observed = await row.observe(row.files);
      const pass = verdict(row.expect, observed);
      rows.push({ label: row.label, stack: row.stack, expect: row.expect, observed, pass });
      for (const k of Object.keys(row.expect)) {
        const ok = observed[k] === row.expect[k];
        process.stdout.write(`  ${ok ? 'PASS' : 'FAIL'} ${k}: expected ${row.expect[k]}, got ${observed[k]}\n`);
      }
    }
    summary = {
      timestamp: new Date().toISOString(),
      env: { envoyVictim: await envoyPin('victim/Dockerfile'), envoyDefense: await envoyPin('defense/Dockerfile') },
      matrix: rows,
      pass: rows.every((r) => r.pass)
    };
  } catch (err) {
    summary = { timestamp: new Date().toISOString(), pass: false, error: err.message };
    process.stderr.write(`regression error: ${err.message}\n`);
  } finally {
    await mkdir(outDir, { recursive: true }).catch(() => {});
    await writeFile(outFile, `${JSON.stringify(summary, null, 2)}\n`).catch(() => {});
    await freshStack(BASE).catch(() => {}); // always leave the lab insecure-default
  }

  process.stdout.write(`\n# overall: ${summary.pass ? 'PASS' : 'FAIL'} (evidence/regression/summary.json)\n`);
  process.exit(summary.pass ? 0 : 1);
}

main();
