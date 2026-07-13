const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const http = require("http");
const { randomUUID } = require("crypto");
const { chromium } = require("playwright");

const ATTACKER_ORIGIN = process.env.ATTACKER_ORIGIN || "http://attacker.lab08.test:8080";
const VICTIM_ORIGIN = process.env.VICTIM_ORIGIN || "http://victim.lab08.test:8080";
const SAMPLE_COUNT = Number(process.env.SAMPLE_COUNT || 30);
const HEADLESS = process.env.HEADLESS !== "false";
const OUT_DIR = path.join(process.cwd(), "results", "fetch-matrix");
const STATES = ["guest", "user", "admin"];
const MODES = ["insecure", "secure"];
const CSP_ALLOW = ["guest", "user", "admin", "landing"];
const CONTAINER_IMAGE = "mcr.microsoft.com/playwright:v1.61.0-noble";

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

function scenarioIdFor(mode, state) {
  return `${mode}-${state}`;
}

function requestIdFor(runId, scenarioId, sampleIndex, allow) {
  return `${runId}__${scenarioId}__s${sampleIndex}__${allow}`;
}

function parseRequestId(requestId) {
  const match = String(requestId || "").match(/^(.+)__(insecure|secure)-(guest|user|admin)__s(\d+)__(guest|user|admin|landing)$/);
  if (!match) return {};
  return {
    runId: match[1],
    scenarioId: `${match[2]}-${match[3]}`,
    mode: match[2],
    state: match[3],
    sampleIndex: Number(match[4]),
    allow: match[5]
  };
}

function expectedTarget(mode, state) {
  return mode === "secure" ? "landing" : state;
}

function summarizeRows(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.scenarioId)) grouped.set(row.scenarioId, []);
    grouped.get(row.scenarioId).push(row);
  }

  const result = [];
  for (const [scenarioId, items] of grouped.entries()) {
    const scores = Object.fromEntries(CSP_ALLOW.map((key) => [key, 0]));
    const samples = new Set();
    for (const item of items) {
      samples.add(item.sampleIndex);
      const violations = Array.isArray(item.signal.violations) ? item.signal.violations : [];
      if (violations.length === 0) {
        scores[item.allow] += 1;
      }
    }
    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const winner = ranked[0] || ["unknown", 0];
    const runnerUp = ranked[1] || ["unknown", 0];
    const inferredTarget = winner[1] > 0 && winner[1] > runnerUp[1] ? winner[0] : "unknown";
    const state = items[0] ? items[0].state : "unknown";
    const mode = items[0] ? items[0].mode : "unknown";
    result.push({
      scenarioId,
      state,
      mode,
      expectedTarget: expectedTarget(mode, state),
      inferredTarget,
      passed: inferredTarget === expectedTarget(mode, state),
      confidence: samples.size > 0 ? winner[1] / samples.size : 0,
      noise: samples.size > 0 ? Math.max(0, samples.size - winner[1]) / samples.size : 1,
      scores,
      samples: samples.size,
      rows: items.length
    });
  }
  return result.sort((a, b) => a.scenarioId.localeCompare(b.scenarioId));
}

function enrichGroundTruth(groundTruth) {
  const events = Array.isArray(groundTruth.events) ? groundTruth.events : [];
  return {
    ...groundTruth,
    events: events.map((event) => {
      if (event.type !== "redirect") return event;
      return {
        ...parseRequestId(event.requestId),
        ...event
      };
    })
  };
}

async function writeJson(file, data) {
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

async function main() {
  await ensureDirs();
  await waitForService(`${ATTACKER_ORIGIN}/health`);
  await waitForService(`${VICTIM_ORIGIN}/health`);
  await request("POST", `${VICTIM_ORIGIN}/debug/reset`);

  const runId = randomUUID();
  const browser = await chromium.launch({ headless: HEADLESS });
  const metadata = {
    runId,
    timestamp: new Date().toISOString(),
    sampleCount: SAMPLE_COUNT,
    headless: HEADLESS,
    headed: !HEADLESS,
    attackerOrigin: ATTACKER_ORIGIN,
    victimOrigin: VICTIM_ORIGIN,
    browserName: "chromium",
    browserVersion: browser.version(),
    playwrightVersion: require("playwright/package.json").version,
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    containerImage: CONTAINER_IMAGE
  };

  const attackerRows = [];
  const debugRows = [];

  for (const mode of MODES) {
    for (const state of STATES) {
      const scenarioId = scenarioIdFor(mode, state);
      for (let sampleIndex = 0; sampleIndex < SAMPLE_COUNT; sampleIndex += 1) {
        for (const allow of CSP_ALLOW) {
          const requestId = requestIdFor(runId, scenarioId, sampleIndex, allow);
          const context = await browser.newContext();
          await prepareVictimSession(context, state, mode);
          const page = await context.newPage();
          const attackerPage = `${ATTACKER_ORIGIN}/probe-csp.html?allow=${allow}`;
          await page.goto(attackerPage, { waitUntil: "domcontentloaded" });
          const victimUrl = `${VICTIM_ORIGIN}/?rid=${encodeURIComponent(requestId)}`;
          const signal = await page.evaluate((url) => window.runCspProbe(url), victimUrl);
          attackerRows.push({
            runId,
            scenarioId,
            state,
            mode,
            sampleIndex,
            requestId,
            allow,
            surface: signal.surface,
            attackerPage,
            victimEndpoint: "/",
            signal
          });
          debugRows.push({
            runId,
            scenarioId,
            state,
            mode,
            sampleIndex,
            requestId,
            allow,
            note: "The harness prepared the victim session in the same browser context before opening attacker origin; Playwright network data was not used for inference."
          });
          await context.close();
        }
      }
    }
  }

  await browser.close();

  const groundTruth = enrichGroundTruth(await getGroundTruth());
  const scenarioSummary = summarizeRows(attackerRows);
  const allPassed = scenarioSummary.every((row) => row.passed);

  await writeJson(path.join(OUT_DIR, "raw", "attacker-observed", "fetch-matrix-attacker-observed.json"), attackerRows);
  await writeJson(path.join(OUT_DIR, "raw", "ground-truth", "fetch-matrix-ground-truth.json"), groundTruth);
  await writeJson(path.join(OUT_DIR, "raw", "debug-trace", "fetch-matrix-debug-notes.json"), debugRows);
  await writeJson(path.join(OUT_DIR, "browser-metadata.json"), metadata);

  const summary = `# Lab08 Fetch Matrix Harness Summary

Generated: ${metadata.timestamp}

Run ID: \`${runId}\`

## Result

- Harness result: ${allPassed ? "PASS" : "FAIL"}
- Sample count per scenario: ${SAMPLE_COUNT}
- Observation surface: CSP \`connect-src\` browser policy side-effect baseline.

This is not a claim that Chrome connection-pool prioritization was reproduced.

## Scenario Summary

\`\`\`json
${JSON.stringify(scenarioSummary, null, 2)}
\`\`\`

## Required Sample Fields

Every attacker-observed and debug sample row includes:

- \`runId\`
- \`scenarioId\`
- \`state\`
- \`mode\`
- \`sampleIndex\`
- \`requestId\`

## What The Attacker Could Observe

- Page JavaScript return values from \`securitypolicyviolation\` events.
- Page JavaScript \`fetch\` resolution or rejection under CSP.

## What Only The Observer Or Harness Could Observe

- Victim state and mode configured before each scenario.
- Actual redirect target from victim ground-truth logs.
- Playwright browser version and execution metadata.

## What Was Excluded From Inference

- Playwright network events.
- HAR and DevTools Protocol data.
- Proxy logs and server logs.
- \`response.url()\` and \`request.redirectedFrom()\`.
- Cross-origin response body, headers, DOM, cookies, or CORS-protected data.

## Output Files

- \`raw/attacker-observed/fetch-matrix-attacker-observed.json\`
- \`raw/ground-truth/fetch-matrix-ground-truth.json\`
- \`raw/debug-trace/fetch-matrix-debug-notes.json\`
- \`browser-metadata.json\`
`;
  await fs.writeFile(path.join(OUT_DIR, "summary.md"), summary);
  console.log(summary);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
