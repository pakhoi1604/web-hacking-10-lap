const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const test = require('node:test');
const {
  createApp,
  createSeedNotes,
  renderSearchResults,
} = require('../victim/src/app');

const {
  CACHEABLE_PRIVATE,
  CP1_HIT_QUERY,
  CP1_MISS_QUERY,
  CP2_CANDIDATES,
  CP2_PREFIX,
  NAV_COMPONENT_LENGTH,
  NOTE_VIEW_MODES,
  TRAINING_MAX_HEADER_SIZE,
  buildPrivateMetadata,
  searchNotes,
} = require('../victim/src/lab-model');

function testSession() {
  return {
    notes: createSeedNotes(),
    profile: {
      displayName: 'Alice Reader',
      plan: 'Private reading workspace',
    },
  };
}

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

function renderedMetadata(query, view = 'detailed') {
  const body = renderSearchResults(testSession(), query, view);
  return {
    body,
    metadata: buildPrivateMetadata({ body, mode: 'insecure' }),
  };
}

function etagSize(etag) {
  const match = /^W\/"([0-9a-f]+)-/.exec(etag || '');
  assert.ok(match, `unexpected ETag ${etag}`);
  return Number.parseInt(match[1], 16);
}

test('E-SURFACE-001 Lab06 active surface is private notes search', () => {
  assert.deepEqual(NOTE_VIEW_MODES, ['compact', 'detailed']);
  assert.equal(CP1_HIT_QUERY, 'release');
  assert.equal(CP1_MISS_QUERY, 'no-such-volume');
  assert.equal(CP2_PREFIX, 'FLAG{');
  assert.deepEqual(CP2_CANDIDATES, ['m', 'x', 'r', '7']);
});

test('E-SURFACE-002 CP2 bounded candidate set has one matching prefix', () => {
  const session = testSession();
  const matches = CP2_CANDIDATES.filter((candidate) => (
    searchNotes(session.notes, `${CP2_PREFIX}${candidate}`).length > 0
  ));
  assert.equal(matches.length, 1);
});

test('E-ETAG-001 rendered detailed hit and miss cross the intended byte boundary', () => {
  const miss = renderedMetadata(CP1_MISS_QUERY);
  const hit = renderedMetadata(CP1_HIT_QUERY);

  assert.equal(miss.metadata.cacheControl, CACHEABLE_PRIVATE);
  assert.equal(hit.metadata.cacheControl, CACHEABLE_PRIVATE);
  assert.ok(etagSize(miss.metadata.etag) < 0x1000, `miss body length ${miss.metadata.bodyLength}`);
  assert.ok(etagSize(hit.metadata.etag) >= 0x1000, `hit body length ${hit.metadata.bodyLength}`);
  assert.equal(miss.metadata.etagLength + 1, hit.metadata.etagLength);
});

test('E-ETAG-002 CP2 candidate set has one long rendered-body validator', () => {
  const buckets = CP2_CANDIDATES.map((candidate) => {
    const { body, metadata } = renderedMetadata(`${CP2_PREFIX}${candidate}`);
    assert.equal(body.includes('manga_cache'), false);
    return etagSize(metadata.etag) >= 0x1000;
  });
  assert.equal(buckets.filter(Boolean).length, 1);
});

test('E-ORACLE-001 request-size boundary is configured at HTTP server layer', () => {
  const miss = renderedMetadata(CP1_MISS_QUERY).metadata;
  const hit = renderedMetadata(CP1_HIT_QUERY).metadata;
  const appJs = fs.readFileSync(path.join(__dirname, '..', 'victim', 'src', 'app.js'), 'utf8');
  const serverJs = fs.readFileSync(path.join(__dirname, '..', 'victim', 'server.js'), 'utf8');

  assert.equal(miss.etagLength + 1, hit.etagLength);
  assert.equal(TRAINING_MAX_HEADER_SIZE, 1700);
  assert.equal(NAV_COMPONENT_LENGTH, 520);
  assert.match(serverJs, /http\.createServer\(\{ maxHeaderSize \}, app\)/);
  assert.doesNotMatch(appJs, /status\(431\)|Request Header Fields Too Large|Referer|Sec-Fetch-Site|origin mismatch|wouldTripHeaderLimit/);
});

test('E-ORACLE-002 attacker scaffold records bounded raw history measurements only', () => {
  const attackerJs = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'app.js'), 'utf8');
  const attackerHtml = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'index.html'), 'utf8');
  const measureHtml = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'measure.html'), 'utf8');
  const attackerPublic = `${attackerJs}\n${attackerHtml}\n${measureHtml}`;

  assert.match(attackerJs, /const DEFAULT_REPEAT_COUNT = 1;/);
  assert.match(attackerJs, /const EXTENDED_REPEAT_COUNT = 5;/);
  assert.match(attackerHtml, /<textarea id="victimEndpoints" name="victimEndpoints"/);
  assert.match(attackerHtml, /<button type="submit" name="runCount" value="1">Run once<\/button>/);
  assert.match(attackerHtml, /<button type="submit" name="runCount" value="5">Run 5 times<\/button>/);
  assert.match(attackerPublic, /browser history length measurement/);
  assert.match(attackerPublic, /Raw Measurement Rows/);
  assert.match(attackerPublic, /Initial history/);
  assert.match(attackerPublic, /Final history/);
  assert.match(attackerPublic, /Delta/);
  assert.match(attackerPublic, /Elapsed ms/);
  assert.match(attackerJs, /initialHistoryLength/);
  assert.match(attackerJs, /finalHistoryLength/);
  assert.match(attackerJs, /historyDelta/);
  assert.match(attackerJs, /openMeasurementWindow/);
  assert.match(attackerJs, /measurementReturnUrl/);
  assert.match(attackerJs, /\/measure\.html/);
  assert.match(attackerJs, /lab06_measure_window/);
  assert.match(attackerJs, /nav/);
  assert.match(attackerJs, /NAV_COMPONENT_LENGTH/);
  assert.match(attackerJs, /cannotRead/);
  assert.match(attackerJs, /cannotObserve/);
  assert.match(attackerPublic, /response body, response headers, HTTP status, ETag, Content-Length/);
  assert.doesNotMatch(attackerPublic, /iframe\.onload|HTML iframe navigation elapsed time|Raw Timing Rows/);
  assert.doesNotMatch(attackerPublic, /Recover flag|Run full alphabet|Next char automatically/i);
  assert.doesNotMatch(attackerPublic, /correct|incorrect|answer mapping|recovered flag/i);
  assert.doesNotMatch(attackerPublic, /hit\/miss|stable fast|stable slow|slow means/i);
  assert.doesNotMatch(attackerJs, /Date\.now\(\).*window\.open|popup\.close/);
  assert.doesNotMatch(attackerHtml, /placeholder=/);
  assert.match(attackerHtml, /<pre id="result" hidden><\/pre>/);
});

test('E-DOC-001 active docs describe Private Notes bounded-prefix flow', () => {
  const root = path.join(__dirname, '..');
  const guide = fs.readFileSync(path.join(root, 'guide.md'), 'utf8');
  const glossary = fs.readFileSync(path.join(root, 'glossary.md'), 'utf8');
  const cp1 = fs.readFileSync(path.join(root, 'docs', 'CP1.md'), 'utf8');
  const cp2 = fs.readFileSync(path.join(root, 'docs', 'CP2.md'), 'utf8');
  const cp3 = fs.readFileSync(path.join(root, 'docs', 'CP3.md'), 'utf8');
  const combined = `${guide}\n${glossary}\n${cp1}\n${cp2}\n${cp3}`;

  assert.match(guide, /## Ethical Use/);
  assert.match(guide, /## Scenario/);
  assert.match(guide, /## Mission/);
  assert.match(guide, /CP1: use DevTools or Burp to calibrate private search metadata/);
  assert.match(guide, /CP2: use attacker-origin browser measurements to infer one bounded next-character property/);
  assert.match(guide, /\/me\/notes\/search\?q=release&view=detailed/);
  assert.match(guide, /\/me\/notes\/search\?q=no-such-volume&view=detailed/);
  assert.match(guide, /FLAG\{/);
  assert.doesNotMatch(guide, /role-filter|room-membership|Chat Rooms|community profile tabs/i);

  assert.match(glossary, /## Private Notes Search/);
  assert.match(glossary, /## Bounded Prefix Property/);
  assert.match(glossary, /## Browser History Measurement/);
  assert.doesNotMatch(glossary, /Room-Membership Bucket|Fast Navigation|Slow Navigation/);

  for (const doc of [cp1, cp2, cp3]) {
    assert.match(doc, /Step-by-Step Solution/);
    assert.match(doc, /#### Request/);
    assert.match(doc, /#### Expected Response/);
    assert.match(doc, /#### Reason/);
    assert.match(doc, /## Expected Answer/);
    assert.match(doc, /## Validation/);
    assert.match(doc, /## Common Failure Cases/);
    assert.doesNotMatch(doc, /Signal A|Signal B/);
    assert.doesNotMatch(doc, /Host: localhost:5006\//);
    assert.doesNotMatch(doc, /Host: localhost:5106\//);
  }

  assert.match(cp1, /Private Metadata Reconnaissance/);
  assert.match(cp1, /\/me\/notes\/search\?q=release&view=detailed/);
  assert.match(cp1, /\/me\/notes\/search\?q=no-such-volume&view=detailed/);
  assert.match(cp1, /browser revalidation sends If-None-Match/);
  assert.match(cp1, /CP1 is reconnaissance only/);
  assert.doesNotMatch(cp1, /431 Request Header Fields Too Large/);

  assert.match(cp2, /Bounded Prefix Oracle/);
  assert.match(cp2, /which one candidate appears to be the next character after FLAG\{/);
  assert.match(cp2, /\/me\/notes\/search\?q=FLAG%7Bm&view=detailed/);
  assert.match(cp2, /raw browser history measurements/);
  assert.match(cp2, /request size plus the one-byte `If-None-Match` length difference/);
  assert.match(cp2, /initial\s+final\s+delta/i);
  assert.match(cp2, /The attacker-origin page did not read the victim response body, headers, status, ETag, or Content-Length/);
  assert.doesNotMatch(cp2, /recover the full value for CP2 completion/i);
  assert.doesNotMatch(cp2, /recover the full flag|required full|run full alphabet/i);
  assert.doesNotMatch(cp2, /FLAG%7Bm.{0,80}(correct|hit|match|slow|431|answer)/i);
  assert.doesNotMatch(cp2, /(correct|hit|match|slow|431|answer).{0,80}FLAG%7Bm/i);

  assert.match(cp3, /Remediation and Regression/);
  assert.match(cp3, /\/me\/notes/);
  assert.match(cp3, /Cache-Control: no-store/);
  assert.match(cp3, /No `ETag` header should be present/);
  assert.match(cp3, /public asset caching still works/);
  assert.doesNotMatch(combined, /\/chat\/rooms|translator|moderator|curator|reader/);
});

test('E-INFRA-001 active lab config uses localhost ports without host-file setup', () => {
  const root = path.join(__dirname, '..');
  const files = [
    'docker-compose.yml',
    'infra/nginx.conf',
    'attacker/public/app.js',
    'infra/browser-runner/run-oracle.js',
    'setup-lab-env.md',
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

test('E-UI-001 victim product pages render normal MangaVault notes navigation', async (t) => {
  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }
  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    const paths = [
      '/me/notes',
      '/me/notes/search?q=release&view=detailed',
      '/me/notes/search?q=no-such-volume&view=detailed',
      '/me/notes/search?q=FLAG%7Bm&view=detailed',
      '/settings',
    ];
    for (const pathname of paths) {
      const response = await fetchText(base, pathname);
      assert.equal(response.status, 200);
      assert.match(response.body, /MangaVault/);
      assert.match(response.body, /Private Notes/);
      assert.match(response.body, /Settings/);
      assert.match(response.body, /Logout/);
      assert.doesNotMatch(response.body, /manga_cache/);
      assert.doesNotMatch(response.body, /Community|Chat Rooms|Role filters/);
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
    /etag/i,
    /guard/i,
    /secret/i,
    /state group/i,
    /padding/i,
    /boundary/i,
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
      fetchText(base, '/me/notes'),
      fetchText(base, '/me/notes/search?q=release&view=detailed'),
      fetchText(base, '/me/notes/search?q=no-such-volume&view=detailed'),
      fetchText(base, '/me/notes/search?q=FLAG%7Bm&view=detailed'),
      fetchText(base, '/settings'),
    ]);
    for (const { body } of pages) {
      for (const pattern of forbidden) {
        assert.doesNotMatch(body, pattern);
      }
      assert.doesNotMatch(body, /manga_cache/);
    }
  });
});

test('E-CACHE-001 secure mode removes private ETags while preserving public asset caching', async (t) => {
  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }
  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    const hit = await fetchText(base, '/me/notes/search?q=release&view=detailed');
    const miss = await fetchText(base, '/me/notes/search?q=no-such-volume&view=detailed');
    assert.equal(hit.status, 200);
    assert.equal(miss.status, 200);
    assert.equal(hit.headers.get('cache-control'), CACHEABLE_PRIVATE);
    assert.equal(miss.headers.get('cache-control'), CACHEABLE_PRIVATE);
    assert.ok(etagSize(hit.headers.get('etag')) >= 0x1000);
    assert.ok(etagSize(miss.headers.get('etag')) < 0x1000);
  });

  await withServer(createApp({ mode: 'secure' }), async (base) => {
    for (const pathname of ['/me/notes', '/me/notes/search?q=release&view=detailed', '/me/notes/search?q=FLAG%7Bm&view=detailed']) {
      const response = await fetchText(base, pathname);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('etag'), null);
    }

    const publicAsset = await fetchText(base, '/styles.css');
    assert.equal(publicAsset.status, 200);
    assert.equal(publicAsset.headers.get('cache-control'), 'public, max-age=300');
  });
});

test('E-OBS-001 warm-up observer route is not part of the active challenge', async (t) => {
  if (!hasVictimDependencies()) {
    t.skip('victim npm dependencies are not installed locally');
    return;
  }
  await withServer(createApp({ mode: 'insecure' }), async (base) => {
    const response = await fetchText(base, '/observer/cache-trace');
    assert.equal(response.status, 404);
  });
});
