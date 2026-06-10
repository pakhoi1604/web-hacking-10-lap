const { chromium } = require('playwright');

const attackerOrigin = process.env.ATTACKER_ORIGIN || 'http://proxy:8081';
const repeatCount = 5;
const routes = [
  '/me/notes/search?q=FLAG%7Bm&view=detailed',
  '/me/notes/search?q=FLAG%7Bx&view=detailed',
  '/me/notes/search?q=FLAG%7Br&view=detailed',
  '/me/notes/search?q=FLAG%7B7&view=detailed',
];

async function runCase(page) {
  await page.goto(attackerOrigin, { waitUntil: 'networkidle' });
  await page.fill('#victimEndpoints', routes.join('\n'));
  await page.click('button[name="runCount"][value="5"]');
  await page.waitForFunction((expectedRows) => {
    const text = document.querySelector('#result')?.textContent || '';
    if (!text) {
      return false;
    }
    try {
      const result = JSON.parse(text);
      return Array.isArray(result.observations) && result.observations.length === expectedRows;
    } catch {
      return false;
    }
  }, routes.length * repeatCount, { timeout: 45000 });

  const text = await page.locator('#result').textContent();
  const result = JSON.parse(text);
  if (result.repeatCount !== repeatCount) {
    throw new Error(`expected repeatCount ${repeatCount}, got ${result.repeatCount}`);
  }
  if (!Array.isArray(result.victimRoutes) || result.victimRoutes.join('\n') !== routes.join('\n')) {
    throw new Error('hidden JSON preserved unexpected victimRoutes');
  }
  if (!Array.isArray(result.cannotRead) || !result.cannotRead.includes('ETag')) {
    throw new Error('hidden JSON must preserve cannotRead visibility limits');
  }
  if (!Array.isArray(result.cannotObserve) || !result.cannotObserve.includes('Content-Length')) {
    throw new Error('hidden JSON must preserve cannotObserve visibility limits');
  }

  const rows = await page.locator('#observationRows tr').count();
  if (rows !== routes.length * repeatCount) {
    throw new Error(`expected ${routes.length * repeatCount} raw observation rows, got ${rows}`);
  }

  const routeDeltas = new Map(routes.map((route) => [route, []]));
  for (const observation of result.observations) {
    if (!routes.includes(observation.victimRoute)) {
      throw new Error(`unexpected victimRoute ${observation.victimRoute}`);
    }
    if (!Number.isInteger(observation.run) || observation.run < 1 || observation.run > repeatCount) {
      throw new Error(`${observation.victimRoute} observation has invalid run ${observation.run}`);
    }
    if (typeof observation.elapsedMs !== 'number') {
      throw new Error(`${observation.victimRoute} observation has non-numeric elapsedMs`);
    }
    if (observation.navigationOutcome !== 'measured' && observation.navigationOutcome !== 'measurement interrupted') {
      throw new Error(`${observation.victimRoute} unexpected navigationOutcome ${observation.navigationOutcome}`);
    }
    if (observation.historyDelta !== null && typeof observation.historyDelta !== 'number') {
      throw new Error(`${observation.victimRoute} historyDelta must be numeric or null`);
    }
    routeDeltas.get(observation.victimRoute).push(observation.historyDelta);
  }

  const dominantDeltas = [...routeDeltas.entries()].map(([route, deltas]) => {
    const numeric = deltas.filter((delta) => typeof delta === 'number');
    if (numeric.length < Math.ceil(repeatCount / 2)) {
      return { delta: null, route };
    }
    const counts = new Map();
    for (const delta of numeric) {
      counts.set(delta, (counts.get(delta) || 0) + 1);
    }
    const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!dominant || dominant[1] < Math.ceil(repeatCount / 2)) {
      return { delta: null, route };
    }
    return { delta: dominant[0], route };
  });

  if (dominantDeltas.some(({ delta }) => delta === null)) {
    throw new Error('expected repeatable raw history measurements for each bounded route');
  }

  const clusterCounts = new Map();
  for (const { delta } of dominantDeltas) {
    clusterCounts.set(delta, (clusterCounts.get(delta) || 0) + 1);
  }

  if (![...clusterCounts.values()].includes(1) || clusterCounts.size !== 2) {
    throw new Error('expected exactly one bounded route to form a distinct history-delta cluster');
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  try {
    await runCase(page);
    console.log('Lab06 browser-runner raw history measurement checks passed');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
