const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const http = require("http");
const { randomUUID } = require("crypto");
const { chromium } = require("playwright");

const ATTACKER_ORIGIN = process.env.ATTACKER_ORIGIN || "http://attacker.lab08.test:8080";
const VICTIM_ORIGIN = process.env.VICTIM_ORIGIN || "http://victim.lab08.test:8080";
const SAMPLE_COUNT = Number(process.env.SAMPLE_COUNT || 100);
const HEADLESS = process.env.HEADLESS !== "false";
const MYSTERY_STATE = process.env.MYSTERY_STATE || "admin";
const OUT_DIR = path.join(process.cwd(), "results", "fetch-audit");
const CONTAINER_IMAGE = "mcr.microsoft.com/playwright:v1.61.0-noble";
const PROBES = [
  { probeId: "probe-a", allow: "guest" },
  { probeId: "probe-b", allow: "user" },
  { probeId: "probe-c", allow: "admin" },
  { probeId: "probe-d", allow: "landing" }
];
const CALIBRATION_SESSIONS = [
  { scenarioId: "calibration-1", setupState: "guest" },
  { scenarioId: "calibration-2", setupState: "user" },
  { scenarioId: "calibration-3", setupState: "admin" }
];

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
  await fs.mkdir(path.join(OUT_DIR, "validation"), { recursive: true });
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

async function prepareVictimSession(context, state) {
  const response = await context.request.post(`${VICTIM_ORIGIN}/session/state`, {
    form: { state, mode: "insecure" }
  });
  if (response.status() !== 200) {
    throw new Error(`failed to set fetch-audit state ${state}: ${await response.text()}`);
  }
}

async function getGroundTruth() {
  const response = await request("GET", `${VICTIM_ORIGIN}/debug/events`);
  if (response.status !== 200) {
    throw new Error(`failed to read ground truth: ${response.body}`);
  }
  return JSON.parse(response.body);
}

function requestIdFor(runId, scenarioId, sampleIndex, probeId) {
  return `${runId}__${scenarioId}__s${sampleIndex}__${probeId}`;
}

function cspEventStatus(signal) {
  const violations = Array.isArray(signal.violations) ? signal.violations : [];
  return violations.length > 0 ? "present" : "missing";
}

function percentile(sortedValues, ratio) {
  if (sortedValues.length === 0) return null;
  const index = Math.min(sortedValues.length - 1, Math.ceil(sortedValues.length * ratio) - 1);
  return sortedValues[index];
}

function summarizeDiagnostics(attackerRows, validationRows) {
  const byScenario = new Map();
  for (const row of attackerRows) {
    if (!byScenario.has(row.scenarioId)) byScenario.set(row.scenarioId, []);
    byScenario.get(row.scenarioId).push(row);
  }

  return Array.from(byScenario.entries()).map(([scenarioId, rows]) => {
    const validation = validationRows.find((item) => item.scenarioId === scenarioId);
    const expectedProbeId = validation ? validation.expectedProbeId : null;
    const disagreementCount = expectedProbeId
      ? rows.filter((row) => {
        const expectedStatus = row.probeId === expectedProbeId ? "missing" : "present";
        return row.cspEventStatus !== expectedStatus;
      }).length
      : 0;
    const elapsedValues = rows
      .map((row) => Number(row.elapsedMs))
      .filter((value) => Number.isFinite(value))
      .sort((a, b) => a - b);
    const eventCounts = { present: 0, missing: 0 };
    const fetchOutcomes = {};
    for (const row of rows) {
      eventCounts[row.cspEventStatus] = (eventCounts[row.cspEventStatus] || 0) + 1;
      fetchOutcomes[row.fetchOutcome] = (fetchOutcomes[row.fetchOutcome] || 0) + 1;
    }
    return {
      scenarioId,
      validationOnly: true,
      expectedProbeId,
      totalRows: rows.length,
      disagreementCount,
      eventPresentRate: rows.length > 0 ? eventCounts.present / rows.length : 0,
      eventMissingRate: rows.length > 0 ? eventCounts.missing / rows.length : 0,
      fetchOutcomes,
      elapsedMs: {
        min: elapsedValues[0] ?? null,
        median: percentile(elapsedValues, 0.5),
        p95: percentile(elapsedValues, 0.95)
      }
    };
  });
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
    containerImage: CONTAINER_IMAGE,
    mode: "fetch-audit",
    artificialNoise: false,
    filteringApplied: false
  };

  const scenarios = [
    ...CALIBRATION_SESSIONS,
    { scenarioId: "mystery-fixed", setupState: MYSTERY_STATE }
  ];
  const probeMapping = Object.fromEntries(PROBES.map((probe) => [probe.probeId, probe.allow]));
  const validationRows = scenarios.map((scenario) => ({
    scenarioId: scenario.scenarioId,
    validationOnly: true,
    setupState: scenario.setupState,
    expectedProbeId: PROBES.find((probe) => probe.allow === scenario.setupState).probeId,
    note: "Instructor/harness-only mapping. Do not copy this into attacker-visible CP2 evidence."
  }));

  const attackerRows = [];
  const debugRows = [];

  for (const scenario of scenarios) {
    for (let sampleIndex = 0; sampleIndex < SAMPLE_COUNT; sampleIndex += 1) {
      for (const probe of PROBES) {
        const requestId = requestIdFor(runId, scenario.scenarioId, sampleIndex, probe.probeId);
        const context = await browser.newContext();
        await prepareVictimSession(context, scenario.setupState);
        const page = await context.newPage();
        const attackerPage = `${ATTACKER_ORIGIN}/probe-csp.html?probe=${probe.probeId}`;
        await page.goto(attackerPage, { waitUntil: "domcontentloaded" });
        const victimUrl = `${VICTIM_ORIGIN}/?rid=${encodeURIComponent(requestId)}`;
        const signal = await page.evaluate((url) => window.runCspProbe(url), victimUrl);
        const violations = Array.isArray(signal.violations) ? signal.violations : [];
        attackerRows.push({
          runId,
          scenarioId: scenario.scenarioId,
          sampleId: `sample-${String(sampleIndex + 1).padStart(3, "0")}`,
          sampleIndex,
          probeId: probe.probeId,
          requestId,
          victimEndpoint: "/",
          surface: signal.surface,
          cspEventStatus: cspEventStatus(signal),
          fetchOutcome: signal.fetchOutcome,
          elapsedMs: signal.elapsedMs,
          blockedUriCount: violations.length,
          blockedURIs: violations.map((violation) => violation.blockedURI || ""),
          rawNote: "raw browser-observed row; no inference, filtering, or artificial noise applied",
          signal
        });
        debugRows.push({
          runId,
          scenarioId: scenario.scenarioId,
          sampleIndex,
          probeId: probe.probeId,
          requestId,
          validationOnly: true,
          note: "Harness prepared the victim session; Playwright network data was not used as attacker evidence."
        });
        await context.close();
      }
    }
  }

  await browser.close();

  const groundTruth = await getGroundTruth();
  const diagnostics = summarizeDiagnostics(attackerRows, validationRows);

  await writeJson(path.join(OUT_DIR, "raw", "attacker-observed", "fetch-audit-attacker-observed.json"), attackerRows);
  await writeJson(path.join(OUT_DIR, "raw", "ground-truth", "fetch-audit-ground-truth.json"), {
    validationOnly: true,
    probeMapping,
    mystery: {
      scenarioId: "mystery-fixed",
      setupState: MYSTERY_STATE,
      note: "Fixed CP2 mystery profile for v1. This is validation-only ground truth."
    },
    events: groundTruth.events || []
  });
  await writeJson(path.join(OUT_DIR, "raw", "debug-trace", "fetch-audit-debug-notes.json"), debugRows);
  await writeJson(path.join(OUT_DIR, "validation", "fetch-audit-noise-audit.json"), {
    validationOnly: true,
    artificialNoise: false,
    filteringApplied: false,
    diagnostics
  });
  await writeJson(path.join(OUT_DIR, "browser-metadata.json"), metadata);

  const summary = `# Lab08 Fetch Audit Noise Audit Summary

Generated: ${metadata.timestamp}

Run ID: \`${runId}\`

## Result

- Observation surface: CSP \`connect-src\` browser policy side-effect baseline.
- Sample count per scenario: ${SAMPLE_COUNT}
- Artificial noise added: false
- Filtering applied: false
- Validation-only diagnostics: \`validation/fetch-audit-noise-audit.json\`

This run records natural browser/runtime variance first. Filtering rules are intentionally deferred.

## Validation-Only Diagnostics

\`\`\`json
${JSON.stringify(diagnostics, null, 2)}
\`\`\`

## Attacker-Visible Raw Fields

- \`scenarioId\`
- \`sampleId\`
- \`probeId\`
- \`requestId\`
- \`cspEventStatus\`
- \`fetchOutcome\`
- \`elapsedMs\`
- \`blockedUriCount\`
- \`blockedURIs\`
- \`rawNote\`

## Validation-Only Fields

- Probe-to-target mapping.
- Fixed mystery profile ground truth.
- Disagreement counts and timing aggregates.
- Victim debug events.

## Output Files

- \`raw/attacker-observed/fetch-audit-attacker-observed.json\`
- \`raw/ground-truth/fetch-audit-ground-truth.json\`
- \`raw/debug-trace/fetch-audit-debug-notes.json\`
- \`validation/fetch-audit-noise-audit.json\`
- \`browser-metadata.json\`
`;
  await fs.writeFile(path.join(OUT_DIR, "summary.md"), summary);
  console.log(summary);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
