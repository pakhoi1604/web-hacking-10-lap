// Exploit runner for lab01 "Successful Errors" (Blind SSTI).
//
// Sends each payload to a TARGET, captures the raw response as evidence, and
// decides whether the vulnerable error channel leaked attacker-controlled data.
// Writes a summary.json carrying a fresh ISO timestamp so the M3 regression gate
// can reject stale evidence (a runner that crashes after a prior run left a
// summary must not be able to false-pass).
//
// Env:
//   BASE_URL      target base URL (default insecure victim on 127.0.0.1:5000)
//   TARGET        'insecure' | 'secure' — sets the expected leak outcome
//   EVIDENCE_DIR  where to write captures + summary.json (default evidence/<target>)
//
// Verdict per payload = HTTP 500 (the "successful error") AND the flag/engine
// marker present in the body. errorLeaked = the two blocking SSTI/RCE verdicts.
// Exit 0 when errorLeaked matches the target's expectation, else 1. The gate
// reads the summary rather than trusting this exit code.

import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

import { PAYLOADS } from './payloads.mjs';

const labRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = (process.env.BASE_URL || 'http://127.0.0.1:5000').replace(/\/$/, '');
const target = process.env.TARGET === 'secure' ? 'secure' : 'insecure';
const expectedLeak = target === 'insecure';
const evidenceDir = process.env.EVIDENCE_DIR || `evidence/${target}`;

// A leak needs BOTH the error channel (500) and the marker in the body.
function markerPresent(marker, body) {
    return marker instanceof RegExp ? marker.test(body) : body.includes(marker);
}

async function capture(payload) {
    let status = 0;
    let body = '';
    try {
        const response = await fetch(baseUrl + payload.path, { method: payload.method });
        status = response.status;
        body = await response.text();
    } catch (error) {
        body = `__fetch_error__: ${error.message}`;
    }
    const leaked = status === 500 && markerPresent(payload.marker, body);
    return { payload, status, body, leaked };
}

async function main() {
    // resolve() honors an absolute EVIDENCE_DIR (unit tests pass a tmp dir) and
    // joins a relative one under the lab root (the gate passes evidence/<target>).
    const outputDir = resolve(labRoot, evidenceDir);
    await mkdir(outputDir, { recursive: true });

    const verdicts = {};
    for (const payload of PAYLOADS) {
        const result = await capture(payload);
        verdicts[payload.key] = result.leaked;
        await writeFile(
            join(outputDir, payload.evidenceFile),
            `# ${payload.key} — HTTP ${result.status} — leaked=${result.leaked}\n` +
                `# ${payload.method} ${baseUrl}${payload.path}\n\n${result.body}\n`
        );
        console.log(`${result.leaked ? 'LEAK' : ' ok '}  ${payload.key.padEnd(12)} HTTP ${result.status}`);
    }

    // errorLeaked = the "successful errors" primitive: at least one blocking
    // SSTI/RCE exfil succeeded through the error channel.
    const errorLeaked = PAYLOADS.filter((p) => p.blocking).some((p) => verdicts[p.key]);
    const match = errorLeaked === expectedLeak;

    const summary = {
        target,
        baseUrl,
        timestamp: new Date().toISOString(),
        verdicts,
        errorLeaked,
        expectedLeak,
        match
    };
    await writeFile(join(outputDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
    console.log(`\n${JSON.stringify(summary, null, 2)}`);

    if (!match) {
        console.error(`FAIL: target=${target} errorLeaked=${errorLeaked} expected=${expectedLeak}`);
        process.exit(1);
    }
}

await main();
