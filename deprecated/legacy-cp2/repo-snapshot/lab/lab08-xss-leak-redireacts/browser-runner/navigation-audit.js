const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const https = require("https");
const { randomUUID } = require("crypto");
const { chromium } = require("playwright");
const {
  CLASSIFIER_VERSION,
  STATES,
  PROBES,
  INSECURE_MAPPING,
  SECURE_MAPPING,
  classifyMatrix
} = require("./navigation-classifier");

const ATTACKER_ORIGIN = process.env.NAV_ATTACKER_ORIGIN || "https://attacker.evil.test";
const VICTIM_ORIGIN = process.env.NAV_VICTIM_ORIGIN || "https://victim.lab08.test";
const SAMPLE_COUNT = Number(process.env.SAMPLE_COUNT || 30);
const HEADLESS = process.env.HEADLESS !== "false";
const NAV_MODE = process.env.NAV_MODE || "insecure";
const OUT_DIR = path.join(process.cwd(), "results", "navigation-audit");
const CONTAINER_IMAGE = "mcr.microsoft.com/playwright:v1.61.0-noble";
const EXPECTED_NO_VIOLATION = NAV_MODE === "secure" ? SECURE_MAPPING : INSECURE_MAPPING;
const EXPECTED_TARGETS = {
  "probe-a": "https://guest.lab08.test",
  "probe-b": "https://user.lab08.test",
  "probe-c": "https://admin.lab08.test",
  "probe-d": "https://landing.lab08.test"
};

function request(method, rawUrl, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(rawUrl);
    const data = body ? new URLSearchParams(body).toString() : "";
    const req = https.request({
      method,
      hostname: url.hostname,
      port: url.port || 443,
      path: `${url.pathname}${url.search}`,
      rejectUnauthorized: false,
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

async function prepareVictimSession(context, state, mode) {
  const response = await context.request.post(`${VICTIM_ORIGIN}/session/state`, {
    form: { state, mode: mode || "insecure" }
  });
  if (response.status() !== 200) {
    throw new Error(`failed to set navigation-audit state ${state}: ${await response.text()}`);
  }
}

async function getVictimEvents(context) {
  const response = await context.request.get(`${VICTIM_ORIGIN}/debug/events`);
  if (response.status() !== 200) return [];
  const data = await response.json();
  return Array.isArray(data.events) ? data.events : [];
}

async function validatePreparedSession(context, expectedState) {
  const response = await context.request.get(`${VICTIM_ORIGIN}/session`);
  return {
    validationOnly: true,
    expectedState,
    sessionEndpointStatus: response.status(),
    preparedSessionExists: response.status() === 200
  };
}

function requestIdFor(runId, state, sampleIndex, probeId) {
  return `${runId}__navigation-${state}__s${sampleIndex}__${probeId}`;
}

function parseCspPolicy(policy) {
  const directives = {};
  for (const rawDirective of String(policy || "").split(";")) {
    const parts = rawDirective.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) continue;
    directives[parts[0]] = parts.slice(1);
  }
  return directives;
}

async function captureProbePolicy(probeId, requestId) {
  const victim = `${VICTIM_ORIGIN}/?rid=${encodeURIComponent(requestId)}`;
  const response = await request(
    "GET",
    `${ATTACKER_ORIGIN}/probe-nav.html?probe=${encodeURIComponent(probeId)}&rid=${encodeURIComponent(requestId)}&victim=${encodeURIComponent(victim)}`
  );
  const policy = response.headers["content-security-policy"] || "";
  const directives = parseCspPolicy(policy);
  const formAction = directives["form-action"] || [];
  const candidateTarget = EXPECTED_TARGETS[probeId] || null;
  return {
    validationOnly: true,
    probeId,
    requestId,
    status: response.status,
    effectiveCspPolicy: policy,
    formAction,
    reportUri: directives["report-uri"] || [],
    submittedFormAction: VICTIM_ORIGIN,
    initialVictimOriginAllowed: formAction.includes(VICTIM_ORIGIN),
    candidateTarget,
    candidateTargetAllowed: candidateTarget ? formAction.includes(candidateTarget) : false
  };
}

function findCorrelatedRedirect(events, requestId) {
  return events
    .filter((event) => event.type === "redirect" && event.requestId === requestId)
    .at(-1) || null;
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
    mode: "navigation-audit",
    navMode: NAV_MODE,
    oracleUnderTest: "csp-form-action-top-level-navigation",
    classifierVersion: CLASSIFIER_VERSION
  };

  const attackerRows = [];
  const debugRows = [];
  const policyDiagnostics = [];
  const requestDiagnostics = [];

  for (const state of STATES) {
    for (let sampleIndex = 0; sampleIndex < SAMPLE_COUNT; sampleIndex += 1) {
      for (const probeId of PROBES) {
        const requestId = requestIdFor(runId, state, sampleIndex, probeId);
        const context = await browser.newContext({ ignoreHTTPSErrors: true });
        await prepareVictimSession(context, state, NAV_MODE);
        const sessionValidation = await validatePreparedSession(context, state);
        const policyValidation = await captureProbePolicy(probeId, requestId);
        policyDiagnostics.push(policyValidation);
        const page = await context.newPage();
        await page.goto(`${ATTACKER_ORIGIN}/cp2`, { waitUntil: "domcontentloaded" });
        const signal = await page.evaluate(
          ({ id, rid }) => window.runSingleNavigationProbe(id, rid),
          { id: probeId, rid: requestId }
        );
        const events = await getVictimEvents(context);
        const correlatedRedirect = findCorrelatedRedirect(events, requestId);
        requestDiagnostics.push({
          validationOnly: true,
          runId,
          state,
          sampleIndex,
          probeId,
          requestId,
          expectedTarget: NAV_MODE === "secure" ? "landing.lab08.test" : `${state}.lab08.test`,
          correlatedRedirectFound: Boolean(correlatedRedirect),
          actualRedirectTarget: correlatedRedirect ? correlatedRedirect.redirectTarget : null,
          actualTargetHostname: correlatedRedirect ? correlatedRedirect.targetHostname : null,
          sessionCookiePresentOnVictimRequest: correlatedRedirect ? correlatedRedirect.sessionCookiePresent : null,
          sessionRoleMatchedExpected: correlatedRedirect ? correlatedRedirect.sessionRole === state : null,
          sessionRole: correlatedRedirect ? correlatedRedirect.sessionRole : null,
          secFetchSite: correlatedRedirect ? correlatedRedirect.secFetchSite : null,
          secFetchMode: correlatedRedirect ? correlatedRedirect.secFetchMode : null,
          secFetchDest: correlatedRedirect ? correlatedRedirect.secFetchDest : null
        });
        attackerRows.push({
          schemaVersion: "lab08.cp2.navigation-raw.v2",
          runId,
          scenarioId: `navigation-${NAV_MODE}-${state}`,
          state,
          mode: NAV_MODE,
          sampleId: `sample-${String(sampleIndex + 1).padStart(3, "0")}`,
          sampleIndex,
          probeId,
          requestId,
          victimEndpoint: "/",
          surface: signal.surface,
          cspEventStatus: signal.cspEventStatus,
          navigationOutcome: signal.navigationOutcome,
          navigation: signal.navigation || {
            status: signal.navigationOutcome,
            popupOpened: signal.popupOpened
          },
          cspEvent: signal.cspEvent || {
            status: signal.cspEventStatus,
            count: signal.eventCount || 0,
            violations: Array.isArray(signal.violations) ? signal.violations : []
          },
          cspReport: signal.cspReport || {
            status: signal.reportCount > 0 ? "present" : "missing",
            count: signal.reportCount || 0,
            reports: Array.isArray(signal.reports) ? signal.reports : []
          },
          timing: signal.timing || {
            elapsedMs: signal.elapsedMs
          },
          popupOpened: signal.popupOpened,
          eventCount: signal.eventCount || 0,
          reportCount: signal.reportCount || 0,
          elapsedMs: signal.elapsedMs,
          violationCount: Array.isArray(signal.violations) ? signal.violations.length : 0,
          rawNote: "raw top-level navigation row; no inference, filtering, or artificial noise applied",
          signal
        });
        debugRows.push({
          runId,
          state,
          sampleIndex,
          probeId,
          requestId,
          sessionValidation,
          validationOnly: true,
          note: "Harness prepared the victim session; Playwright network events were not used as attacker evidence."
        });
        await context.close();
      }
    }
  }

  await browser.close();

  const matrix = classifyMatrix(attackerRows, NAV_MODE);
  const diagnostics = matrix.diagnostics;
  const pass = matrix.pass;

  await writeJson(path.join(OUT_DIR, "raw", "attacker-observed", "navigation-audit-attacker-observed.json"), attackerRows);
  await writeJson(path.join(OUT_DIR, "raw", "debug-trace", "navigation-audit-debug-notes.json"), debugRows);
  await writeJson(path.join(OUT_DIR, "validation", "navigation-audit-navigation-diagnostics.json"), {
    validationOnly: true,
    pass,
    classification: matrix.reason,
    classifierVersion: CLASSIFIER_VERSION,
    anyPopupBlocked: matrix.anyPopupBlocked,
    diagnostics,
    policyDiagnostics,
    requestDiagnostics
  });
  await writeJson(path.join(OUT_DIR, "browser-metadata.json"), metadata);

  const expectedMappingDesc = Object.entries(EXPECTED_NO_VIOLATION)
    .map(([state, probe]) => `  - ${state} -> ${probe}`)
    .join("\n");

  const summary = `# Lab08 Navigation Audit Navigation Oracle Validation

Generated: ${metadata.timestamp}

Run ID: \`${runId}\`

## Result

- Harness result: ${pass ? "PASS" : "FAIL"}
- Classifier result: ${matrix.reason}
- Classifier version: ${CLASSIFIER_VERSION}
- Observation surface: CSP \`form-action\` top-level popup navigation.
- Report collection: \`report-uri\` to attacker origin, polled same-origin.
- Sample count per account: ${SAMPLE_COUNT}
- Validation mode: ${NAV_MODE}
- Expected no-violation mapping:\n${expectedMappingDesc}
- Any popup-blocked rows: ${matrix.anyPopupBlocked ? "yes" : "no"}
- Validation diagnostics: \`validation/navigation-audit-navigation-diagnostics.json\`
- ${NAV_MODE === "secure"
    ? "Equivalent no-signal distributions are accepted only as secure-mode collapse evidence."
    : "No-signal outcomes such as `all-probes-present` and `all-probes-missing` are failures, not CP2 evidence."}

## Diagnostics

\`\`\`json
${JSON.stringify(diagnostics, null, 2)}
\`\`\`

If this result is FAIL, do not present the navigation/form oracle as the primary
CP2 solution.
`;
  await fs.writeFile(path.join(OUT_DIR, "summary.md"), summary);
  console.log(summary);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
