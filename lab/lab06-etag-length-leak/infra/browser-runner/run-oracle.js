const { chromium } = require('playwright');

const attackerOrigin = process.env.ATTACKER_ORIGIN || 'http://proxy:8081';

const cases = [
  { expected: 'stable error event', surface: 'search', value: 'alpha' },
  { expected: 'stable load event', surface: 'search', value: 'missing' },
  { expected: 'stable error event', surface: 'resource', value: 'course-archive' },
  { expected: 'stable load event', surface: 'resource', value: 'missing-collection' },
  { expected: 'stable error event', surface: 'account', value: 'group-a' },
  { expected: 'stable load event', surface: 'account', value: 'group-b' },
];

async function runCase(page, testCase) {
  await page.goto(attackerOrigin, { waitUntil: 'networkidle' });
  await page.selectOption('#surface', testCase.surface);
  await page.fill('#query', testCase.value);
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => {
    const text = document.querySelector('#result')?.textContent || '';
    return text.includes('finalBehavior');
  });

  const text = await page.locator('#result').textContent();
  const result = JSON.parse(text);
  if (result.finalBehavior !== testCase.expected) {
    throw new Error(`${testCase.surface}:${testCase.value} expected ${testCase.expected}, got ${result.finalBehavior}`);
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  try {
    for (const testCase of cases) {
      await runCase(page, testCase);
    }
    console.log('Lab06 browser-runner insecure oracle checks passed');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
