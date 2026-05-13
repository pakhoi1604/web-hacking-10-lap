const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const test = require('node:test');
const { createApp } = require('../victim/src/app');

const {
  ETAG_HEADER_LIMIT,
  SURFACES,
  TARGET_LENGTHS,
  buildProbeResponse,
  evaluateSurface,
  wouldTripHeaderLimit,
} = require('../victim/src/lab-model');

const session = {
  accountState: 'group-a',
  collections: {
    'course-archive': true,
    'lab-notes': true,
  },
  notes: ['Private scholarship note: alpha is present in this lab session.'],
};

async function withServer(app, callback) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    return await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function hasVictimDependencies() {
  try {
    require.resolve('express', { paths: [path.join(__dirname, '..', 'victim')] });
    return true;
  } catch {
    return false;
  }
}

async function fetchText(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    redirect: 'manual',
    ...options,
  });
  return {
    body: await response.text(),
    headers: response.headers,
    status: response.status,
  };
}

test('E-SURFACE-001 Lab06 defines exactly three insecure challenge surfaces', () => {
  assert.deepEqual(Object.keys(SURFACES).sort(), ['account', 'resource', 'search']);
});

test('E-SURFACE-002 each CP surface has a bounded branch A and branch B', () => {
  const cases = [
    ['search', 'alpha', 'missing'],
    ['resource', 'course-archive', 'missing-collection'],
    ['account', 'group-a', 'group-b'],
  ];

  for (const [surface, hitValue, missValue] of cases) {
    assert.equal(evaluateSurface(session, { surface, value: hitValue }).hit, true);
    assert.equal(evaluateSurface(session, { surface, value: missValue }).hit, false);
  }
});

test('E-ETAG-001 insecure hit and miss responses cross the intended byte boundary', () => {
  const miss = buildProbeResponse({ session, surface: 'search', value: 'missing', mode: 'insecure' });
  const hit = buildProbeResponse({ session, surface: 'search', value: 'alpha', mode: 'insecure' });

  assert.equal(miss.hit, false);
  assert.equal(hit.hit, true);
  assert.equal(miss.responseLength, TARGET_LENGTHS.miss);
  assert.equal(hit.responseLength, TARGET_LENGTHS.hit);
});

test('E-ETAG-002 weak ETag length differs when the body size hex field grows', () => {
  const miss = buildProbeResponse({ session, surface: 'resource', value: 'missing-collection', mode: 'insecure' });
  const hit = buildProbeResponse({ session, surface: 'resource', value: 'course-archive', mode: 'insecure' });

  assert.match(miss.etag, /^W\/"fff-/);
  assert.match(hit.etag, /^W\/"1000-/);
  assert.equal(miss.etagLength + 1, hit.etagLength);
});

test('E-ORACLE-001 lab guard distinguishes short and long If-None-Match values', () => {
  const miss = buildProbeResponse({ session, surface: 'account', value: 'group-b', mode: 'insecure' });
  const hit = buildProbeResponse({ session, surface: 'account', value: 'group-a', mode: 'insecure' });

  assert.equal(ETAG_HEADER_LIMIT, hit.etagLength);
  assert.equal(wouldTripHeaderLimit(miss.etag), false);
  assert.equal(wouldTripHeaderLimit(hit.etag), true);
});

test('E-ORACLE-002 attacker scaffold enforces N equals 5 and browser-event observations only', () => {
  const attackerJs = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'app.js'), 'utf8');
  const attackerHtml = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'index.html'), 'utf8');
  const attackerPublic = `${attackerJs}\n${attackerHtml}`;

  assert.match(attackerJs, /const REPEAT_COUNT = 5;/);
  assert.match(attackerPublic, /load event/);
  assert.match(attackerPublic, /error event/);
  assert.match(attackerPublic, /timeout/);
  assert.match(attackerPublic, /Attacker callback/);
  assert.match(attackerPublic, /Raw browser event/);
  assert.match(attackerPublic, /Original victim response/);
  assert.match(attackerPublic, /Probe Setup/);
  assert.match(attackerPublic, /Browser Action/);
  assert.match(attackerPublic, /Attacker Visibility/);
  assert.match(attackerPublic, /Repeated Behavior/);
  assert.match(attackerPublic, /Interpretation Prompt/);
  assert.match(attackerPublic, /Comparison support/);
  assert.match(attackerPublic, /Challenge value B optional comparison/);
  assert.match(attackerPublic, /Victim route/);
  assert.match(attackerPublic, /script load probe/);
  assert.match(attackerPublic, /Cannot observe/);
  assert.match(attackerPublic, /timing bucket/);
  assert.match(attackerPublic, /event\.type/);
  assert.match(attackerPublic, /unavailable to attacker page/);
  assert.match(attackerPublic, /Repeated observation/);
  assert.match(attackerPublic, /Meaning/);
  assert.match(attackerPublic, /script\.onload/);
  assert.match(attackerPublic, /script\.onerror/);
  assert.match(attackerHtml, /<pre id="result" hidden><\/pre>/);
  assert.match(attackerJs, /attackerMessage/);
  assert.match(attackerJs, /cannotRead/);
  assert.match(attackerPublic, /unstable/i);
  assert.match(attackerJs, /finalBehavior/);
  assert.match(attackerJs, /observations/);
  assert.match(attackerJs, /stability/);
  assert.match(attackerJs, /comparison/);
  assert.match(attackerJs, /victimRoute/);
  assert.doesNotMatch(attackerHtml, /<ol id="events">/);
  assert.doesNotMatch(attackerHtml, /<pre id="result"><\/pre>/);
  assert.doesNotMatch(attackerPublic, /Signal A|Signal B|finalSignal|signals|hit\/miss/i);
  assert.doesNotMatch(attackerPublic, /W\/"|If-None-Match|Cache-Control|long ETag branch|short ETag branch/);
});

test('E-DOC-001 active docs split student brief from CP solution guides', () => {
  const root = path.join(__dirname, '..');
  const guide = fs.readFileSync(path.join(root, 'guide.md'), 'utf8');
  const glossary = fs.readFileSync(path.join(root, 'glossary.md'), 'utf8');
  const cp1 = fs.readFileSync(path.join(root, 'docs', 'CP1.md'), 'utf8');
  const cp2 = fs.readFileSync(path.join(root, 'docs', 'CP2.md'), 'utf8');
  const cp3 = fs.readFileSync(path.join(root, 'docs', 'CP3.md'), 'utf8');

  assert.match(guide, /## Ethical Use/);
  assert.match(guide, /## Scenario/);
  assert.match(guide, /## Mission/);
  assert.match(guide, /## Hints/);
  assert.match(guide, /## Evidence/);
  assert.match(guide, /## Submission/);
  assert.match(guide, /RFC 9110/);
  assert.match(guide, /RFC 9111/);
  assert.match(guide, /CP1: infer whether a private note search has a match/);
  assert.match(guide, /CP2: infer whether a private collection\/resource exists/);
  assert.match(guide, /CP3: infer whether the dashboard\/account state matches a bounded guess/);
  assert.doesNotMatch(guide, /Signal B maps/i);
  assert.doesNotMatch(guide, /Signal A maps/i);
  assert.doesNotMatch(guide, /Signal A|Signal B/);
  assert.doesNotMatch(guide, /alpha is a private note/i);
  assert.doesNotMatch(guide, /course-archive exists/i);
  assert.doesNotMatch(guide, /group-a matches/i);

  assert.match(glossary, /## ETag/);
  assert.match(glossary, /## Blind Oracle/);
  assert.match(glossary, /## XS-Leak/);
  assert.match(glossary, /## Load Event/);
  assert.match(glossary, /## Error Event/);
  assert.match(glossary, /## Timeout/);

  for (const doc of [cp1, cp2, cp3]) {
    assert.match(doc, /Step-by-Step Solution/);
    assert.match(doc, /#### Request/);
    assert.match(doc, /#### Expected Response/);
    assert.match(doc, /#### Reason/);
    assert.match(doc, /## Expected Answer/);
    assert.match(doc, /stable error event/);
    assert.match(doc, /stable load event/);
    assert.match(doc, /Attacker callback/);
    assert.match(doc, /Raw browser event/);
    assert.match(doc, /Original victim response/);
    assert.match(doc, /Probe Setup/);
    assert.match(doc, /Browser Action/);
    assert.match(doc, /Attacker Visibility/);
    assert.match(doc, /Interpretation Prompt/);
    assert.match(doc, /Comparison support/);
    assert.match(doc, /event\.type/);
    assert.match(doc, /Repeated observation/);
    assert.match(doc, /Meaning/);
    assert.match(doc, /## Validation/);
    assert.match(doc, /## Common Failure Cases/);
    assert.doesNotMatch(doc, /Signal A|Signal B/);
    assert.doesNotMatch(doc, /Host: localhost:5006\//);
    assert.doesNotMatch(doc, /Host: localhost:5106\//);
  }

  assert.match(cp1, /`alpha` is a private note search hit/);
  assert.match(cp1, /`missing` is a private note search miss/);
  assert.match(cp1, /`stable error event` maps to hit/);
  assert.match(cp1, /`stable load event` maps to miss/);

  assert.match(cp2, /`course-archive` exists/);
  assert.match(cp2, /`missing-collection` does not exist/);
  assert.match(cp2, /`stable error event` maps to exists/);
  assert.match(cp2, /`stable load event` maps to missing/);

  assert.match(cp3, /`group-a` matches the local account state/);
  assert.match(cp3, /`group-b` does not match/);
  assert.match(cp3, /`stable error event` maps to matching state/);
  assert.match(cp3, /`stable load event` maps to non-matching state/);
});

test('E-INFRA-001 active lab config uses localhost ports without host-file setup', () => {
  const root = path.join(__dirname, '..');
  const files = [
    'docker-compose.yml',
    'infra/nginx.conf',
    'attacker/public/app.js',
    'infra/browser-runner/run-oracle.js',
    'setup-lap-env.md',
    'guide.md',
    'docs/CP1.md',
    'docs/CP2.md',
    'docs/CP3.md',
  ];
  const combined = files.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');

  assert.match(combined, /localhost:5006/);
  assert.match(combined, /localhost:5106/);
  assert.doesNotMatch(combined, new RegExp('lab' + '\\.test'));
  assert.doesNotMatch(combined, new RegExp('/etc/' + 'hosts'));
  for (const forbidden of ['host' + 's-file', 'alia' + 'ses:', 'server' + '_name']) {
    assert.doesNotMatch(combined, new RegExp(forbidden));
  }
});

test('E-UI-001 victim product pages render normal MangaVault navigation', async (t) => {
  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }
  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    const paths = ['/me/dashboard', '/me/notes', '/me/notes/search?q=alpha', '/me/collections', '/me/collections/course-archive', '/settings'];
    for (const pathname of paths) {
      const response = await fetchText(base, pathname);
      assert.equal(response.status, 200);
      assert.match(response.body, /MangaVault/);
      assert.match(response.body, /Dashboard/);
      assert.match(response.body, /Private Notes/);
      assert.match(response.body, /Collections/);
      assert.match(response.body, /Settings/);
      assert.match(response.body, /Logout/);
    }
  });
});

test('E-UI-002 victim product UI does not expose lab-debug terms', async (t) => {
  const forbidden = [
    /Challenge surface/i,
    /Challenge value/i,
    /Inspect ETag/i,
    /debugOutput/i,
    /etagLength/i,
    /responseLength/i,
    /insecureReference/i,
    /Signal A/i,
    /Signal B/i,
    /hit\/miss/i,
    /oracle/i,
  ];
  const publicFiles = ['index.html', 'app.js'].map((file) => fs.readFileSync(path.join(__dirname, '..', 'victim', 'public', file), 'utf8')).join('\n');
  for (const pattern of forbidden) {
    assert.doesNotMatch(publicFiles, pattern);
  }

  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }

  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    const pages = await Promise.all([
      fetchText(base, '/me/dashboard'),
      fetchText(base, '/me/notes'),
      fetchText(base, '/me/notes/search?q=alpha'),
      fetchText(base, '/me/collections/course-archive'),
      fetchText(base, '/settings'),
    ]);
    for (const { body } of pages) {
      for (const pattern of forbidden) {
        assert.doesNotMatch(body, pattern);
      }
    }
  });
});

test('E-CACHE-001 product search keeps private ETag only in insecure mode', async (t) => {
  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }
  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    const response = await fetchText(base, '/me/notes/search?q=alpha');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, max-age=0, must-revalidate');
    assert.match(response.headers.get('etag'), /^W\/"1000-/);
  });

  await withServer(createApp({ mode: 'secure' }), async (base) => {
    const response = await fetchText(base, '/me/notes/search?q=alpha');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('etag'), null);
  });
});

test('E-OBS-001 observer exposes only warm-up metadata and can be disabled', async (t) => {
  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }
  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    await fetchText(base, '/me/notes/search?q=alpha');
    const response = await fetchText(base, '/observer/cache-trace');
    assert.equal(response.status, 200);
    assert.match(response.body, /Warm-up Observer/);
    assert.match(response.body, /ETag present/);
    assert.match(response.body, /If-None-Match present/);
    assert.match(response.body, /Content length bucket/);
    assert.doesNotMatch(response.body, /W\/"/);
    assert.doesNotMatch(response.body, /etagLength|responseLength|insecureReference|Signal A|Signal B|hit true|hit false/i);
  });

  await withServer(createApp({ mode: 'insecure', challengeMode: true }), async (base) => {
    const response = await fetchText(base, '/observer/cache-trace');
    assert.equal(response.status, 404);
  });
});
