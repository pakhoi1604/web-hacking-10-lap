import puppeteer from "puppeteer";

// Ported from the SECCON CTF 14 "impossible-leak" admin bot.
// Changes vs upstream:
//   - appUrl points at the internal cross-site victim domain (web.victim.test).
//   - flag format changed from SECCON{...} to FLAG{...} (content still [a-z_]).
export const challenge = {
  name: "impossible-leak",
  appUrl: new URL("http://web.victim.test:3000"),
  rateLimit: 3, // max requests per 1 minute
};

export const flag = {
  value: process.env.FLAG,
  validate: (flag) =>
    typeof flag === "string" &&
    flag.length < 24 &&
    /^FLAG\{[a-z_]+\}$/.test(flag),
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const visit = async (url) => {
  console.log(`start: ${url}`);

  const browser = await puppeteer.launch({
    headless: true,
    // Use the Chromium revision bundled with the pinned puppeteer version.
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--js-flags=--noexpose_wasm,--jitless",
      "--disable-features=HttpsFirstBalancedModeAutoEnable",
    ],
  });

  const context = await browser.createBrowserContext();

  try {
    // Create a flag note in the bot's own isolated session.
    const page1 = await context.newPage();
    await page1.goto(challenge.appUrl, { timeout: 3_000 });
    await page1.waitForSelector("#create");
    await page1.type("#create input[name=note]", flag.value);
    await page1.click("#create input[type=submit]");
    await sleep(1_000);
    await page1.close();
    await sleep(1_000);

    // Visit the given URL (attacker page).
    const page2 = await context.newPage();
    await page2.goto(url, { timeout: 3_000 });
    await sleep(60_000);
    await page2.close();
  } catch (e) {
    console.error(e);
  }

  await context.close();
  await browser.close();

  console.log(`end: ${url}`);
};
