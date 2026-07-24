// M3 regression gate: one-command differential proof.
// For each Next.js version, run the DoS and XSS-browser tracks and assert the
// expected verdict. Vulnerable 14.2.6 must reproduce both; patched 14.2.10 must
// reproduce neither. Reads verdicts from each runner's summary JSON rather than
// trusting exit codes (patched runs exit non-zero by design).

import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:3007';

// version → expected verdict for each track. Branch A (Phase 3) means the
// vulnerable build executes the payload in the browser; the patched build must not.
const matrix = [
    { version: '14.2.6', label: 'vulnerable', expect: { dos: true, xss: true } },
    { version: '14.2.10', label: 'patched', expect: { dos: false, xss: false } }
];

// Spawn without throwing on non-zero exit; runners exit 1 on a negative verdict,
// which is the expected outcome for the patched build.
async function run(command, args, env = {}) {
    return execFileAsync(command, args, { cwd: labRoot, env: { ...process.env, ...env } }).then(
        ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
        (error) => ({ code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' })
    );
}

async function composeDown() {
    await run('docker', ['compose', 'down', '-v', '--remove-orphans']);
}

// Bring the victim up with an empty cache. `--force-recreate` replaces the
// container so a prior /dos poison does not contaminate the next capture's
// baseline. Pass build=true for the first bring-up after `down`.
async function freshVictim(version, build) {
    const flags = build ? ['--build', '--force-recreate'] : ['--force-recreate'];
    await run('docker', ['compose', 'up', '-d', ...flags, 'victim'], { NEXT_VERSION: version });
    await waitForVictim();
}

// Run one browser scenario in the pinned Playwright container. Pass the real host
// uid/gid so container-written evidence is host-owned (works where uid != 1000).
async function runBrowserScenario(scenarioKey, version) {
    await run('docker', ['compose', '--profile', 'browser', 'run', '--build', '--rm', 'browser-runner'], {
        SCENARIO: scenarioKey,
        NEXT_VERSION: version,
        HOST_UID: String(process.getuid?.() ?? 1000),
        HOST_GID: String(process.getgid?.() ?? 1000)
    });
}

async function waitForVictim(retries = 40) {
    for (let attempt = 0; attempt < retries; attempt += 1) {
        try {
            const response = await fetch(`${baseUrl}/dos`);
            if (response.ok) return;
        } catch {
            // victim not up yet
        }
        await new Promise((wake) => setTimeout(wake, 1000));
    }
    throw new Error('victim did not become healthy within the wait window');
}

// Read a runner summary and prove it belongs to THIS run. A runner that crashes
// after a prior run left a summary on disk would otherwise let a stale verdict
// satisfy the expectation and false-pass the gate. Each summary carries an ISO
// `timestamp`; require it to be at/after the moment this version's run started.
async function readFreshSummary(relativePath, notBefore) {
    const summary = JSON.parse(await readFile(join(labRoot, relativePath), 'utf8'));
    const stamp = Date.parse(summary.timestamp);
    if (!Number.isFinite(stamp) || stamp < notBefore) {
        throw new Error(`stale or missing summary at ${relativePath} (timestamp=${summary.timestamp}); the runner did not produce fresh evidence this run`);
    }
    return summary;
}

async function runVersion({ version, label, expect }) {
    const runStart = Date.now();
    await composeDown();
    await freshVictim(version, true);

    // DoS verdict (gate source of truth) on a fresh /dos cache.
    await run(process.execPath, ['tests/native-replay.mjs'], {
        BASE_URL: baseUrl,
        EVIDENCE_DIR: `evidence/dos-${version}`,
        NEXT_VERSION: version
    });
    const dos = await readFreshSummary(`evidence/dos-${version}/digest-summary.json`, runStart);

    // Recreate the victim so /dos is un-poisoned again, then capture the DoS
    // browser triptych (baseline must be a clean HTML page). Thesis screenshots;
    // the gate's DoS verdict stays the deterministic host digest above.
    await freshVictim(version, false);
    await runBrowserScenario('dos', version);
    const dosBrowser = await readFreshSummary(`evidence/dos-browser-${version}/summary.json`, runStart);

    // XSS execution proof (gate source of truth). /xss was untouched by the DoS
    // steps, so its baseline is clean on the current victim.
    await runBrowserScenario('xss', version);
    const xss = await readFreshSummary(`evidence/xss-browser-${version}/summary.json`, runStart);

    const observed = {
        nativeReplay: dos.nativeReplay,
        browserExecuted: xss.browserExecuted,
        branch: xss.branch,
        dosReplayVisible: dosBrowser.dosReplayVisible
    };
    const pass = dos.nativeReplay === expect.dos && xss.browserExecuted === expect.xss;
    return { version, label, expect, observed, pass };
}

const results = [];
for (const entry of matrix) {
    console.log(`\n=== ${entry.label} (${entry.version}) ===`);
    results.push(await runVersion(entry));
}
await composeDown();

const summary = {
    baseUrl,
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

console.log('regress PASS: 14.2.6 vulnerable AND 14.2.10 patched confirmed for both DoS and XSS.');
