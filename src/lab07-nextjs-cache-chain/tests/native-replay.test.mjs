import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const runnerPath = new URL('./native-replay.mjs', import.meta.url).pathname;

function html(renderId, marker, extra = '') {
    return `<main><dd id="render-id">${renderId}</dd><dd id="marker">${marker}</dd>${extra}</main>`;
}

async function runScenario({ poison, victim }) {
    const server = http.createServer((request, response) => {
        const isPoison = request.url === '/dos?__nextDataReq=1';
        const current = isPoison ? poison : request.url === '/dos' ? victim : null;
        response.writeHead(current.status, current.headers);
        response.end(current.body);
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const evidenceDirectory = await mkdtemp(join(tmpdir(), 'lab07-native-replay-'));

    try {
        const outcome = await execFileAsync(process.execPath, [runnerPath], {
            env: {
                ...process.env,
                BASE_URL: `http://127.0.0.1:${port}`,
                EVIDENCE_DIR: evidenceDirectory,
                NEXT_VERSION: 'test'
            }
        }).then(
            ({ stdout }) => ({ code: 0, stdout }),
            (error) => ({ code: error.code, stdout: error.stdout })
        );
        const result = JSON.parse(await readFile(join(evidenceDirectory, 'digest-summary.json'), 'utf8'));
        return { ...outcome, result };
    } finally {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
}

test('runner passes only when the clean response has the poison render ID and marker field', async () => {
    const outcome = await runScenario({
        poison: {
            status: 200,
            headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=1' },
            body: JSON.stringify({ pageProps: { renderId: 'poison-id', requestMarker: 'POISON-001' } })
        },
        victim: {
            status: 200,
            headers: { 'content-type': 'text/html' },
            body: html('poison-id', 'POISON-001')
        }
    });

    assert.equal(outcome.code, 0);
    assert.equal(outcome.result.nativeReplay, true);
});

test('runner rejects an unrelated poison string when the clean marker field is not poisoned', async () => {
    const outcome = await runScenario({
        poison: {
            status: 200,
            headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=1' },
            body: JSON.stringify({ pageProps: { renderId: 'poison-id', requestMarker: 'POISON-001' } })
        },
        victim: {
            status: 200,
            headers: { 'content-type': 'text/html' },
            body: html('poison-id', 'clean', '<p>POISON-001 appears here but is not the marker</p>')
        }
    });

    assert.equal(outcome.code, 1);
    assert.equal(outcome.result.nativeReplay, false);
});

test('runner rejects a malformed poison response', async () => {
    const outcome = await runScenario({
        poison: {
            status: 500,
            headers: { 'content-type': 'text/html' },
            body: '<h1>error</h1>'
        },
        victim: {
            status: 200,
            headers: { 'content-type': 'text/html' },
            body: html('fresh-id', 'clean')
        }
    });

    assert.equal(outcome.code, 1);
    assert.equal(outcome.result.nativeReplay, false);
});

test('compose exposes only the direct local victim on port 3007', async () => {
    const compose = await readFile(new URL('../docker-compose.yml', import.meta.url), 'utf8');
    assert.match(compose, /127\.0\.0\.1:3007:3000/);
    assert.doesNotMatch(compose, /nginx|proxy_cache|redis|varnish/i);
});

test('compose wires the browser proof runner behind an explicit profile', async () => {
    const compose = await readFile(new URL('../docker-compose.yml', import.meta.url), 'utf8');
    assert.match(compose, /browser-runner:/);
    assert.match(compose, /profiles:\s+- browser/s);
    assert.match(compose, /BASE_URL: http:\/\/victim:3000/);
    assert.match(compose, /EVIDENCE_ROOT: \/evidence/);
    assert.match(compose, /\.\/evidence:\/evidence/);
});

test('victim pins the vulnerable and patched Next versions without ranges', async () => {
    const vulnerable = await readFile(new URL('../victim/package.json', import.meta.url), 'utf8');
    const patched = await readFile(new URL('../victim/package.patched.json', import.meta.url), 'utf8');
    assert.match(vulnerable, /"next": "14\.2\.6"/);
    assert.match(patched, /"next": "14\.2\.10"/);
    assert.doesNotMatch(vulnerable, /\^14\.2\.6/);
});

test('the XSS route is isolated and documents an explicit unsafe User-Agent sink', async () => {
    const xssRoute = await readFile(new URL('../victim/pages/xss.js', import.meta.url), 'utf8');
    const dosRoute = await readFile(new URL('../victim/pages/dos.js', import.meta.url), 'utf8');
    assert.match(xssRoute, /req\.headers\['user-agent'\]/);
    assert.match(xssRoute, /dangerouslySetInnerHTML/);
    assert.doesNotMatch(dosRoute, /dangerouslySetInnerHTML/);
});

test('the defense victim pins the patched runtime and renders the XSS input as text', async () => {
    const dockerfile = await readFile(new URL('../defense/Dockerfile', import.meta.url), 'utf8');
    const xssRoute = await readFile(new URL('../defense/pages/xss.js', import.meta.url), 'utf8');
    const compose = await readFile(new URL('../docker-compose.secure.yml', import.meta.url), 'utf8');

    assert.match(dockerfile, /COPY package\.json/);
    assert.doesNotMatch(dockerfile, /COPY victim\//);
    const manifest = await readFile(new URL('../defense/package.json', import.meta.url), 'utf8');
    assert.match(manifest, /"next": "14\.2\.10"/);
    assert.doesNotMatch(xssRoute, /dangerouslySetInnerHTML/);
    assert.match(xssRoute, />\{announcementText\}<\/div>/);
    assert.match(compose, /127\.0\.0\.1:3008:3000/);
    assert.doesNotMatch(compose, /nginx|proxy_cache|redis|varnish/i);
});

test('host reset command recreates the local Compose state', async () => {
    const script = await readFile(new URL('../script.sh', import.meta.url), 'utf8');
    assert.match(script, /reset\)\s+docker compose down -v && docker compose up -d/s);
});

test('host script exposes secure Compose build commands for the defense service', async () => {
    const script = await readFile(new URL('../script.sh', import.meta.url), 'utf8');
    assert.match(script, /up-secure\)\s+docker compose -f docker-compose\.secure\.yml up -d --build defense/s);
    assert.match(script, /down-secure\)\s+docker compose -f docker-compose\.secure\.yml down/s);
    assert.match(script, /reset-secure\)\s+docker compose -f docker-compose\.secure\.yml down -v && docker compose -f docker-compose\.secure\.yml up -d --build defense/s);
    assert.match(script, /logs-secure\)\s+docker compose -f docker-compose\.secure\.yml logs -f defense/s);
});

test('host script exposes the browser XSS proof command', async () => {
    const script = await readFile(new URL('../script.sh', import.meta.url), 'utf8');
    assert.match(script, /wait_for_victim\(\)/);
    assert.match(script, /run-xss-browser\)\s+docker compose up -d --force-recreate victim\s+wait_for_victim\s+next_version="\$\(docker compose exec -T victim node -p 'require\("next\/package\.json"\)\.version'\)"/s);
    assert.match(script, /HOST_UID="\$\(id -u\)" HOST_GID="\$\(id -g\)" NEXT_VERSION="\$next_version"[\s\\]+docker compose --profile browser run --build --rm browser-runner/s);
});

test('compose parameterizes the browser runner by scenario and runs as the host user', async () => {
    const compose = await readFile(new URL('../docker-compose.yml', import.meta.url), 'utf8');
    assert.match(compose, /EVIDENCE_ROOT: \/evidence/);
    assert.match(compose, /SCENARIO: \$\{SCENARIO:-xss\}/);
    assert.match(compose, /user: "\$\{HOST_UID:-1000\}:\$\{HOST_GID:-1000\}"/);
});

test('browser runner captures a three-moment story for both scenarios', async () => {
    const runner = await readFile(new URL('./browser-runner/browser-replay.mjs', import.meta.url), 'utf8');
    assert.match(runner, /process\.env\.SCENARIO/);
    assert.match(runner, /xss:\s*\{/s);
    assert.match(runner, /dos:\s*\{/s);
    assert.match(runner, /'baseline\.png'/);
    assert.match(runner, /'poison\.png'/);
    assert.match(runner, /'victim\.png'/);
});

test('host script exposes both browser scenario commands', async () => {
    const script = await readFile(new URL('../script.sh', import.meta.url), 'utf8');
    assert.match(script, /run-xss-browser\)/);
    assert.match(script, /SCENARIO=xss HOST_UID=/);
    assert.match(script, /run-dos-browser\)/);
    assert.match(script, /SCENARIO=dos HOST_UID=/);
});

test('host script exposes the one-command M3 regression gate', async () => {
    const script = await readFile(new URL('../script.sh', import.meta.url), 'utf8');
    assert.match(script, /regress\)\s+node tests\/regression\.mjs/s);
});

test('browser runner pins matching Playwright package and Docker image versions', async () => {
    const manifest = await readFile(new URL('./browser-runner/package.json', import.meta.url), 'utf8');
    const lockfile = await readFile(new URL('./browser-runner/package-lock.json', import.meta.url), 'utf8');
    const dockerfile = await readFile(new URL('./browser-runner/Dockerfile', import.meta.url), 'utf8');
    assert.match(manifest, /"@playwright\/test": "1\.61\.1"/);
    assert.match(lockfile, /"@playwright\/test": "1\.61\.1"/);
    assert.match(dockerfile, /mcr\.microsoft\.com\/playwright:v1\.61\.1-noble/);
    assert.match(dockerfile, /npm ci --omit=dev/);
});
