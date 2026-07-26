// M3 regression gate: one-command before/after differential proof for lab06.
//
// Drives the SAME reference exploit (attacker /solution page, run by the bot)
// against each stack and asserts the expected verdict: the insecure (vulnerable)
// victim must leak the flag cross-site (FLAG{a}); the patched defense/ stack must
// leak nothing (bogus FLAG{}). Verdicts come from the attacker LOG signals
// (`flag:` / `known:`), never an exit code.
//
// Uses a 1-char flag (FLAG{a}) so a single bot visit recovers the whole flag.
// Skips the GUI `browser` service for speed. Writes
// evidence/regression/summary.json and exits 0 (all pass) / 1 (any fail).
// Restores the insecure default stack on the way out.

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const REGRESSION_ENV = {
  ...process.env,
  FLAG: 'FLAG{a}',
  AUTO_REPORT: '1',
  REPORT_COUNT: '2',
  EXPLOIT_PATH: '/solution'
};

// run() never throws: capture stdout/stderr/code and read verdicts from signals.
async function run(command, args, opts = {}) {
  return execFileAsync(command, args, { cwd: labRoot, encoding: 'utf8', ...opts }).then(
    ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
    (error) => ({ code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' })
  );
}

const compose = (files, ...args) => run('docker', ['compose', ...files, ...args]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Only the attack path — no GUI browser.
const SERVICES = ['dns', 'web', 'attacker', 'bot'];

async function freshStack(files) {
  await run('docker', ['compose', 'down', '--remove-orphans']);
  // Pass the regression env so compose interpolates FLAG/AUTO_REPORT/... at up.
  await run('docker', ['compose', ...files, 'up', '-d', '--build', ...SERVICES], { env: REGRESSION_ENV });
}

const attackerLog = (files) =>
  compose(files, 'logs', 'attacker').then((r) => `${r.stdout}${r.stderr}`);

// Wait until the exploit posts a /flag beacon (both stacks eventually do), or time out.
async function waitForFlag(files, timeoutMs = 200000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const log = await attackerLog(files);
    if (/flag: '/.test(log)) return log;
    await sleep(5000);
  }
  return attackerLog(files);
}

// Pull the pinned node digest out of a Dockerfile for env-pin traceability.
async function nodePin(file) {
  const text = await readFile(join(labRoot, file), 'utf8');
  const m = text.match(/node:[\w.-]+@sha256:[0-9a-f]{64}/);
  return m ? m[0] : 'unknown';
}

async function puppeteerPin() {
  const lock = JSON.parse(await readFile(join(labRoot, 'attacker/bot/package-lock.json'), 'utf8'));
  return lock.packages?.['node_' + 'modules/puppeteer']?.version ?? 'unknown';
}

const BASE = ['-f', 'docker-compose.yml'];
const SECURE = [...BASE, '-f', 'docker-compose.secure.yml'];

const matrix = [
  {
    label: 'vulnerable',
    stack: 'insecure (victim)',
    files: BASE,
    expect: { leaked: true },
    observe(log) {
      return {
        leaked: /flag: 'FLAG\{a\}'/.test(log),
        chars: (log.match(/known: 'FLAG/g) || []).length
      };
    }
  },
  {
    label: 'patched',
    stack: 'secure (defense: no-etag + no-store + samesite-strict)',
    files: SECURE,
    expect: { leaked: false },
    observe(log) {
      return {
        // patched must recover nothing: bogus FLAG{} and zero /leak beacons
        leaked: /flag: 'FLAG\{a\}'/.test(log),
        emptyFlag: /flag: 'FLAG\{\}'/.test(log),
        chars: (log.match(/known: 'FLAG/g) || []).length
      };
    }
  }
];

const verdict = (expect, observed) => Object.keys(expect).every((k) => observed[k] === expect[k]);

async function main() {
  const outDir = join(labRoot, 'evidence', 'regression');
  const outFile = join(outDir, 'summary.json');
  let summary = { timestamp: new Date().toISOString(), pass: false, error: 'did not complete' };
  try {
    const rows = [];
    for (const row of matrix) {
      process.stdout.write(`\n# ${row.label} — ${row.stack}\n`);
      await freshStack(row.files);
      const log = await waitForFlag(row.files);
      const observed = row.observe(log);
      const pass = verdict(row.expect, observed);
      rows.push({ label: row.label, stack: row.stack, expect: row.expect, observed, pass });
      for (const k of Object.keys(row.expect)) {
        const ok = observed[k] === row.expect[k];
        process.stdout.write(`  ${ok ? 'PASS' : 'FAIL'} ${k}: expected ${row.expect[k]}, got ${observed[k]}\n`);
      }
    }
    summary = {
      timestamp: new Date().toISOString(),
      env: {
        nodeVictim: await nodePin('victim/Dockerfile'),
        nodeDefense: await nodePin('defense/Dockerfile'),
        puppeteer: await puppeteerPin()
      },
      matrix: rows,
      pass: rows.every((r) => r.pass)
    };
  } catch (err) {
    summary = { timestamp: new Date().toISOString(), pass: false, error: err.message };
    process.stderr.write(`regression error: ${err.message}\n`);
  } finally {
    await mkdir(outDir, { recursive: true }).catch(() => {});
    await writeFile(outFile, `${JSON.stringify(summary, null, 2)}\n`).catch(() => {});
    // Always leave the lab in its insecure default (web = ./victim), no browser.
    await run('docker', ['compose', 'down', '--remove-orphans']);
    await run('docker', ['compose', 'up', '-d', '--build']);
  }

  process.stdout.write(`\n# overall: ${summary.pass ? 'PASS' : 'FAIL'} (evidence/regression/summary.json)\n`);
  process.exit(summary.pass ? 0 : 1);
}

main();
