// M3 regression gate: one-command differential proof for lab01.
//
// Brings up the insecure victim and the secure defense in turn, runs the exploit
// runner against each, and asserts the "successful errors" primitive leaks on the
// victim but not on the defense — the "before error / after patched" contrast the
// lab exists to demonstrate. Reads each verdict from the runner's summary.json
// (not its exit code) and requires a fresh timestamp so a stale summary left on
// disk from a prior run cannot false-pass the gate.

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// target → compose file, host URL, and the expected leak outcome.
const matrix = [
    { target: 'insecure', compose: 'docker-compose.yml', baseUrl: 'http://127.0.0.1:5000', expect: true },
    { target: 'secure', compose: 'docker-compose.secure.yml', baseUrl: 'http://127.0.0.1:5001', expect: false }
];

// Spawn without throwing on non-zero exit; the runner exits 1 on a mismatch,
// which we still want to inspect via its summary rather than crash the gate.
function run(command, args, env = {}) {
    return execFileAsync(command, args, { cwd: labRoot, env: { ...process.env, ...env } }).then(
        ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
        (error) => ({ code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' })
    );
}

async function composeDown(compose) {
    await run('docker', ['compose', '-f', compose, 'down', '-v', '--remove-orphans']);
}

// Bring a target up with a clean state. The caller waits on the host URL.
async function freshTarget(compose) {
    await run('docker', ['compose', '-f', compose, 'up', '-d', '--build', '--force-recreate']);
}

async function waitForHealthy(baseUrl, retries = 40) {
    for (let attempt = 0; attempt < retries; attempt += 1) {
        try {
            const response = await fetch(baseUrl);
            if (response.ok) return;
        } catch {
            // entrypoint not up yet
        }
        await new Promise((wake) => setTimeout(wake, 1000));
    }
    throw new Error(`target did not become healthy within the wait window: ${baseUrl}`);
}

// Read a runner summary and prove it belongs to THIS run. Each summary carries an
// ISO `timestamp`; require it at/after the moment this target's run started.
async function readFreshSummary(relativePath, notBefore) {
    const summary = JSON.parse(await readFile(join(labRoot, relativePath), 'utf8'));
    const stamp = Date.parse(summary.timestamp);
    if (!Number.isFinite(stamp) || stamp < notBefore) {
        throw new Error(`stale or missing summary at ${relativePath} (timestamp=${summary.timestamp}); the runner did not produce fresh evidence this run`);
    }
    return summary;
}

async function runTarget({ target, compose, baseUrl, expect }) {
    const runStart = Date.now();
    await composeDown(compose);
    await freshTarget(compose);
    await waitForHealthy(baseUrl);

    const runner = await run(process.execPath, ['tests/exfil-replay.mjs'], {
        BASE_URL: baseUrl,
        TARGET: target,
        EVIDENCE_DIR: `evidence/${target}`
    });
    // A non-zero runner exit is expected when a target misses its expectation
    // (the gate still judges via the summary below). But surface stderr so a real
    // runner crash is diagnosable instead of masquerading as a stale summary.
    if (runner.code !== 0 && runner.stderr.trim()) {
        console.error(`[${target}] runner stderr:\n${runner.stderr.trim()}`);
    }
    const summary = await readFreshSummary(`evidence/${target}/summary.json`, runStart);
    await composeDown(compose);

    const pass = summary.errorLeaked === expect;
    return { target, expect, observed: { errorLeaked: summary.errorLeaked, verdicts: summary.verdicts }, pass };
}

const results = [];
for (const entry of matrix) {
    console.log(`\n=== ${entry.target} (${entry.compose}) — expect leak=${entry.expect} ===`);
    results.push(await runTarget(entry));
}

const summary = {
    timestamp: new Date().toISOString(),
    matrix: results,
    pass: results.every((result) => result.pass)
};

const outputDir = join(labRoot, 'evidence/regression');
await mkdir(outputDir, { recursive: true });
await writeFile(join(outputDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`\n${JSON.stringify(summary, null, 2)}`);

if (!summary.pass) {
    console.error('regress FAIL: differential expectations not met; see evidence/regression/summary.json');
    process.exit(1);
}

console.log('\nregress PASS: insecure victim leaks AND secure defense blocks — confirmed.');
