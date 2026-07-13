const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const http = require("http");
const { chromium } = require("playwright");

const ATTACKER_ORIGIN = process.env.ATTACKER_ORIGIN || "http://attacker.lab08.test:8080";
const VICTIM_ORIGIN = process.env.VICTIM_ORIGIN || "http://victim.lab08.test:8080";
const SAMPLE_COUNT = Number(process.env.SAMPLE_COUNT || 30);
const HEADLESS = process.env.HEADLESS !== "false";
const OUT_DIR = path.join(process.cwd(), "results", "baseline");
const STATES = ["guest", "user", "admin"];
const MODES = ["insecure", "control"];
const CSP_ALLOW = ["guest", "user", "admin", "landing"];

function request(method, rawUrl, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(rawUrl);
    const data = body ? new URLSearchParams(body).toString() : "";
    const req = http.request({
      method,
      hostname: url.hostname,
      port: url.port || 80,
      path: `${url.pathname}${url.search}`,
      headers: {
        Host: url.host,
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(data)
      }
    }, (res) => {
      let responseBody = "";
      res.on("data", (chunk) => {
        responseBody += chunk;
      });
      res.on("end", () => {
        resolve({ status: res.statusCode, headers: res.headers, body: responseBody });
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

async function ensureDirs() {
  await fs.mkdir(path.join(OUT_DIR, "raw", "attacker-observed"), { recursive: true });
  await fs.mkdir(path.join(OUT_DIR, "raw", "ground-truth"), { recursive: true });
  await fs.mkdir(path.join(OUT_DIR, "raw", "debug-trace"), { recursive: true });
}

async function waitForService(url, attempts = 60) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const response = await request("GET", url);
      if (response.status && response.status < 500) return;
    } catch (error) {
      // Retry while compose services settle.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`service did not become ready: ${url}`);
}

async function prepareVictimSession(context, state, mode) {
  const response = await context.request.post(`${VICTIM_ORIGIN}/session/state`, {
    form: { state, mode }
  });
  if (response.status() !== 200) {
    throw new Error(`failed to set state ${state}/${mode}: ${await response.text()}`);
  }
}

async function getGroundTruth() {
  const response = await request("GET", `${VICTIM_ORIGIN}/debug/events`);
  if (response.status !== 200) {
    throw new Error(`failed to read ground truth: ${response.body}`);
  }
  return JSON.parse(response.body);
}

function summarizeCsp(rows) {
  const grouped = new Map();
  for (const row of rows.filter((item) => item.surface === "csp-fetch-connect-src")) {
    const key = `${row.mode}:${row.state}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }
  const result = [];
  for (const [key, items] of grouped.entries()) {
    const scores = new Map();
    for (const item of items) {
      const allowed = item.allow;
      const noViolation = item.signal.violations.length === 0 && item.signal.fetchOutcome === "resolved";
      if (!scores.has(allowed)) scores.set(allowed, 0);
      if (noViolation) scores.set(allowed, scores.get(allowed) + 1);
    }
    const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
    result.push({
      key,
      inferredTarget: ranked[0] ? ranked[0][0] : "unknown",
      scores: Object.fromEntries(ranked),
      samples: items.length
    });
  }
  return result;
}

function classifyFeasibility(cspSummary) {
  const insecure = cspSummary.filter((row) => row.key.startsWith("insecure:"));
  const control = cspSummary.filter((row) => row.key.startsWith("control:"));
  const insecureOk = insecure.every((row) => {
    const state = row.key.split(":")[1];
    return row.inferredTarget === state;
  });
  const controlOk = control.every((row) => row.inferredTarget === "landing");
  return { insecureOk, controlOk, feasible: insecureOk && controlOk };
}

async function writeJson(file, data) {
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

async function main() {
  await ensureDirs();
  await waitForService(`${ATTACKER_ORIGIN}/health`);
  await waitForService(`${VICTIM_ORIGIN}/health`);
  await request("POST", `${VICTIM_ORIGIN}/debug/reset`);

  const browser = await chromium.launch({ headless: HEADLESS });
  const metadata = {
    timestamp: new Date().toISOString(),
    sampleCount: SAMPLE_COUNT,
    headless: HEADLESS,
    attackerOrigin: ATTACKER_ORIGIN,
    victimOrigin: VICTIM_ORIGIN,
    browserName: "chromium",
    browserVersion: browser.version(),
    playwrightVersion: require("playwright/package.json").version,
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    containerImage: "mcr.microsoft.com/playwright:v1.61.0-noble"
  };

  const attackerRows = [];
  const debugRows = [];

  for (const mode of MODES) {
    for (const state of STATES) {
      for (let sample = 0; sample < SAMPLE_COUNT; sample += 1) {
        const ridBase = `${mode}-${state}-${sample}-${Date.now()}`;
        for (const allow of CSP_ALLOW) {
          const context = await browser.newContext();
          await prepareVictimSession(context, state, mode);
          const page = await context.newPage();
          const pageUrl = `${ATTACKER_ORIGIN}/probe-csp.html?allow=${allow}`;
          await page.goto(pageUrl, { waitUntil: "domcontentloaded" });
          const victimUrl = `${VICTIM_ORIGIN}/?rid=${encodeURIComponent(`${ridBase}-csp-${allow}`)}`;
          const signal = await page.evaluate((url) => window.runCspProbe(url), victimUrl);
          attackerRows.push({
            mode,
            state,
            sample,
            allow,
            surface: signal.surface,
            attackerPage: pageUrl,
            victimEndpoint: "/",
            signal
          });
          await context.close();
        }

        const context = await browser.newContext();
        await prepareVictimSession(context, state, mode);
        const page = await context.newPage();
        await page.goto(`${ATTACKER_ORIGIN}/probe.html`, { waitUntil: "domcontentloaded" });
        const resourceSignal = await page.evaluate(
          (url) => window.runResourceProbe(url),
          `${VICTIM_ORIGIN}/?rid=${encodeURIComponent(`${ridBase}-resource`)}`
        );
        attackerRows.push({
          mode,
          state,
          sample,
          surface: resourceSignal.surface,
          attackerPage: `${ATTACKER_ORIGIN}/probe.html`,
          victimEndpoint: "/",
          signal: resourceSignal
        });

        const popupSignal = await page.evaluate(
          (url) => window.runPopupProbe(url),
          `${VICTIM_ORIGIN}/?rid=${encodeURIComponent(`${ridBase}-popup`)}`
        );
        attackerRows.push({
          mode,
          state,
          sample,
          surface: popupSignal.surface,
          attackerPage: `${ATTACKER_ORIGIN}/probe.html`,
          victimEndpoint: "/",
          signal: popupSignal
        });
        await context.close();

        debugRows.push({
          mode,
          state,
          sample,
          note: "The harness prepared the victim session in the same browser context before opening attacker origin; Playwright network data was not used for inference."
        });
      }
    }
  }

  await browser.close();

  const groundTruth = await getGroundTruth();
  const cspSummary = summarizeCsp(attackerRows);
  const feasibility = classifyFeasibility(cspSummary);

  await writeJson(path.join(OUT_DIR, "raw", "attacker-observed", "baseline-attacker-observed.json"), attackerRows);
  await writeJson(path.join(OUT_DIR, "raw", "ground-truth", "baseline-ground-truth.json"), groundTruth);
  await writeJson(path.join(OUT_DIR, "raw", "debug-trace", "baseline-debug-notes.json"), debugRows);
  await writeJson(path.join(OUT_DIR, "browser-metadata.json"), metadata);

  const summary = `# Lab08 Baseline Feasibility Summary

Generated: ${metadata.timestamp}

## Candidate Surfaces

- Chromium redirect/connection/resource scheduling behavior: sampled with image resource events. This is page-exposed JavaScript, but it is accepted only if it distinguishes insecure states and fails the negative control.
- CSP-based redirect violation behavior: sampled with directive \`connect-src\` and browser action \`fetch(..., { mode: "no-cors", redirect: "follow" })\`. This observes browser policy side effects during redirect handling without reading the cross-origin response.
- Navigation/popup behavior: sampled with \`window.open()\` and page-exposed popup properties.

## Result

- CSP feasibility: ${feasibility.feasible ? "PASS" : "FAIL"}
- Insecure states inferred by CSP candidate: ${feasibility.insecureOk ? "yes" : "no"}
- Negative-control states collapse to landing: ${feasibility.controlOk ? "yes" : "no"}

If CSP passes, this is only a browser policy side-effect baseline for cross-origin redirect inference. It is not a claim that the original Chrome connection-pool prioritization oracle was reproduced.

## CSP Summary

\`\`\`json
${JSON.stringify(cspSummary, null, 2)}
\`\`\`

## What The Attacker Could Observe

- Page JavaScript return values from \`securitypolicyviolation\` events.
- Page JavaScript \`fetch\` resolution or rejection under CSP.
- Page JavaScript image \`load/error/timeout\` events.
- Page JavaScript popup/window properties that are readable without cross-origin DOM access.

## What Only The Observer Or Harness Could Observe

- Victim state configured before each scenario.
- Actual redirect target from victim ground-truth logs.
- Playwright browser version and execution metadata.
- Debug notes and optional traces.

## What Was Excluded From Inference

- Playwright network events.
- HAR and DevTools Protocol data.
- Proxy logs and server logs.
- \`response.url()\` and \`request.redirectedFrom()\`.
- Cross-origin response body, headers, DOM, cookies, or CORS-protected data.
- State-dependent delays, debug headers, status-code differences, or intentional response-size differences.

## Output Files

- \`raw/attacker-observed/baseline-attacker-observed.json\`
- \`raw/ground-truth/baseline-ground-truth.json\`
- \`raw/debug-trace/baseline-debug-notes.json\`
- \`browser-metadata.json\`
`;
  await fs.writeFile(path.join(OUT_DIR, "summary.md"), summary);
  console.log(summary);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
