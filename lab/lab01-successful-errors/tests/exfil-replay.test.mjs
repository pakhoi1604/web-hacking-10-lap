// Fast unit + static regression tests for the lab01 M3 harness. No Docker: the
// behavioral tests spawn the runner against an in-process mock server, and the
// static tests assert the structural commitments that keep the lab at M3.

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const runnerPath = new URL('./exfil-replay.mjs', import.meta.url).pathname;
const labFile = (name) => new URL(`../${name}`, import.meta.url);

// A leaky victim: the Jinja polyglot and the ValueError exfils all answer 500
// with the marker embedded — the "successful errors" oracle.
function leakyHandler(request, response) {
    const url = request.url || '';
    if (url.includes("7/'0'") || url.includes('7%2F%270%27')) {
        response.writeHead(500, { 'content-type': 'text/html' });
        return response.end("<pre>Error: unsupported operand type(s) for /: 'int' and 'str'</pre>");
    }
    if (url.includes('flag_task2')) {
        response.writeHead(500, { 'content-type': 'text/html' });
        return response.end("<pre>Error: 'FLAG{SSTI_BASIC_Jinja2_T3mplat3_1nj3ct10n}\\n' is not in list</pre>");
    }
    if (url.includes('flag_rce')) {
        response.writeHead(500, { 'content-type': 'text/html' });
        return response.end("<pre>Error: 'FLAG{RCE_0wn3d_W3b_S3rv3r_v1a_SSTI}\\n' is not in list</pre>");
    }
    if (url.includes('/safe-render')) {
        response.writeHead(500, { 'content-type': 'text/html' });
        return response.end("<pre>Error: 'FLAG{BYPASS_F1lt3r_Und3rsc0r3_Enc0d1ng}' is not in list</pre>");
    }
    response.writeHead(404);
    response.end('not found');
}

// A patched defense: every payload renders as escaped text at 200, no error
// channel, no flag — exactly what the secure build must do.
function safeHandler(request, response) {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end('<pre>Update dữ liệu thành công</pre>');
}

async function runAgainst(handler, target) {
    const server = http.createServer(handler);
    await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
    const { port } = server.address();
    const evidenceDir = await mkdtemp(join(tmpdir(), 'lab01-exfil-'));
    try {
        const outcome = await execFileAsync(process.execPath, [runnerPath], {
            env: { ...process.env, BASE_URL: `http://127.0.0.1:${port}`, TARGET: target, EVIDENCE_DIR: evidenceDir }
        }).then(
            ({ stdout }) => ({ code: 0, stdout }),
            (error) => ({ code: error.code ?? 1, stdout: error.stdout ?? '' })
        );
        const summary = JSON.parse(await readFile(join(evidenceDir, 'summary.json'), 'utf8'));
        return { ...outcome, summary };
    } finally {
        await new Promise((closed) => server.close(closed));
    }
}

// ── Behavioral: the runner's leak detector ────────────────────────────────────

test('runner flags every leak against a vulnerable error-channel server', async () => {
    const { code, summary } = await runAgainst(leakyHandler, 'insecure');
    assert.equal(summary.errorLeaked, true);
    assert.deepEqual(summary.verdicts, { engineLeaked: true, sstiLeak: true, rceLeak: true, bypassLeak: true });
    assert.equal(summary.match, true);
    assert.equal(code, 0);
});

test('runner reports no leak against a patched server that returns escaped 200s', async () => {
    const { code, summary } = await runAgainst(safeHandler, 'secure');
    assert.equal(summary.errorLeaked, false);
    assert.equal(summary.verdicts.sstiLeak, false);
    assert.equal(summary.verdicts.rceLeak, false);
    assert.equal(summary.match, true);
    assert.equal(code, 0);
});

test('runner exits non-zero when a target violates its expectation (patched build still leaks)', async () => {
    const { code, summary } = await runAgainst(leakyHandler, 'secure');
    assert.equal(summary.errorLeaked, true);
    assert.equal(summary.match, false);
    assert.equal(code, 1);
});

test('a 200 body containing the flag string is NOT a leak — the error channel (500) is required', async () => {
    const { summary } = await runAgainst((request, response) => {
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end('<pre>FLAG{SSTI_BASIC_Jinja2_T3mplat3_1nj3ct10n} FLAG{RCE_0wn3d_W3b_S3rv3r_v1a_SSTI}</pre>');
    }, 'secure');
    assert.equal(summary.errorLeaked, false);
});

// ── Static: structural commitments that keep the lab at M3 ────────────────────

test('secure compose no longer references the removed tester/tests build', async () => {
    const compose = await readFile(labFile('docker-compose.secure.yml'), 'utf8');
    assert.doesNotMatch(compose, /tester/);
    assert.doesNotMatch(compose, /build:\s*\.\/tests/);
});

test('both compose files pin nginx and bind only to localhost on 5000/5001', async () => {
    const base = await readFile(labFile('docker-compose.yml'), 'utf8');
    const secure = await readFile(labFile('docker-compose.secure.yml'), 'utf8');
    assert.match(base, /nginx:1\.27-alpine/);
    assert.match(secure, /nginx:1\.27-alpine/);
    assert.doesNotMatch(base, /nginx:alpine\b/);
    assert.match(base, /127\.0\.0\.1:5000:80/);
    assert.match(secure, /127\.0\.0\.1:5001:81/);
});

test('both targets declare a healthcheck so the gate can wait deterministically', async () => {
    const base = await readFile(labFile('docker-compose.yml'), 'utf8');
    const secure = await readFile(labFile('docker-compose.secure.yml'), 'utf8');
    assert.match(base, /healthcheck:/);
    assert.match(secure, /healthcheck:/);
});

test('dockerfiles install pinned requirements rather than an unpinned flask', async () => {
    const victim = await readFile(labFile('victim/Dockerfile'), 'utf8');
    const defense = await readFile(labFile('defense/Dockerfile'), 'utf8');
    assert.match(victim, /pip install --no-cache-dir -r requirements\.txt/);
    assert.match(defense, /pip install --no-cache-dir -r requirements\.txt/);
    const requirements = await readFile(labFile('victim/requirements.txt'), 'utf8');
    assert.match(requirements, /flask==/i);
});

test('victim dockerfile plants the two flags at the paths the payloads read', async () => {
    const dockerfile = await readFile(labFile('victim/Dockerfile'), 'utf8');
    assert.match(dockerfile, /\/app\/secret\/flag_task2\.txt/);
    assert.match(dockerfile, />\s*\/flag_rce\.txt/);
});

test('victim index documents the RCE flag at its real path, not /tmp', async () => {
    const app = await readFile(labFile('victim/app.py'), 'utf8');
    assert.match(app, /\/flag_rce\.txt/);
    assert.doesNotMatch(app, /\/tmp\/flag_rce\.txt/);
});

test('defense never echoes exception text into the response (no str(e) leak)', async () => {
    const app = await readFile(labFile('defense/app.py'), 'utf8');
    assert.doesNotMatch(app, /return\s+f?['"`][^\n]*\{str\(e\)\}/);
    assert.match(app, /500 Internal Server Error/);
});

test('script.sh exposes the M3 subcommands the gate and graders rely on', async () => {
    const script = await readFile(labFile('script.sh'), 'utf8');
    assert.match(script, /regress\)\s+node tests\/regression\.mjs/s);
    assert.match(script, /check\)/);
    assert.match(script, /\n\s*secure\)/);
    assert.match(script, /run-secure\)/);
    assert.match(script, /wait_for\(\)/);
});
