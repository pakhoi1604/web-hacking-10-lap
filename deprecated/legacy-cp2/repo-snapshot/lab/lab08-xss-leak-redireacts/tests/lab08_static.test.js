const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { classifyMatrix } = require("../browser-runner/navigation-classifier");

const root = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("student documentation set exists", () => {
  for (const relativePath of [
    "guide.md",
    "glossary.md",
    "setup-lap-env.md",
    "docs/CP1.md",
    "docs/CP2.md",
    "docs/CP3.md",
    "docs/defense.md",
    "cp/cp2_guide.md",
    "report.md"
  ]) {
    assert.ok(fs.existsSync(path.join(root, relativePath)), `${relativePath} should exist`);
    assert.ok(read(relativePath).trim().length > 0, `${relativePath} should not be empty`);
  }
});

test("compose defines required lab08 host aliases", () => {
  const compose = read("docker-compose.yml");
  for (const host of [
    "victim.lab08.test",
    "attacker.evil.test",
    "attacker.lab08.test",
    "guest.lab08.test",
    "user.lab08.test",
    "admin.lab08.test",
    "landing.lab08.test"
  ]) {
    assert.match(compose, new RegExp(host.replaceAll(".", "\\.")));
  }
});

test("compose defines primary browser ports and hides legacy service ports", () => {
  const compose = read("docker-compose.yml");
  assert.match(compose, /\bobserver:/);
  assert.match(compose, /\bbrowser:/);
  for (const port of ["6080", "9222"]) {
    assert.match(compose, new RegExp(`127\\.0\\.0\\.1:${port}:${port}`));
  }
  for (const port of ["5008", "5108", "5208", "5308", "5408", "5508", "8080"]) {
    assert.doesNotMatch(compose, new RegExp(`127\\.0\\.0\\.1:${port}:${port}`));
  }
});

test("secure compose overlay enables CP3 secure mode", () => {
  const secureCompose = read("docker-compose.secure.yml");
  assert.match(secureCompose, /LAB_MODE=secure/);
});

test("baseline runner writes the required output files", () => {
  const runner = read("browser-runner/baseline-runner.js");
  for (const expected of [
    "raw/attacker-observed",
    "raw/ground-truth",
    "raw/debug-trace",
    "browser-metadata.json",
    "summary.md"
  ]) {
    assert.match(runner, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("fetch matrix runner writes reproducible harness outputs", () => {
  const runner = read("browser-runner/fetch-matrix.js");
  for (const expected of [
    "results\", \"fetch-matrix",
    "raw\", \"attacker-observed",
    "raw\", \"ground-truth",
    "raw\", \"debug-trace",
    "fetch-matrix-attacker-observed.json",
    "fetch-matrix-ground-truth.json",
    "fetch-matrix-debug-notes.json",
    "browser-metadata.json",
    "summary.md"
  ]) {
    assert.match(runner, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("fetch matrix samples include required recovery identifiers", () => {
  const runner = read("browser-runner/fetch-matrix.js");
  for (const required of [
    "runId",
    "scenarioId",
    "state",
    "mode",
    "sampleIndex",
    "requestId"
  ]) {
    assert.match(runner, new RegExp(required));
  }
  assert.match(runner, /requestIdFor/);
  assert.match(runner, /scenarioIdFor/);
});

test("fetch matrix metadata records browser and container conditions", () => {
  const runner = read("browser-runner/fetch-matrix.js");
  for (const expected of [
    "browserVersion",
    "playwrightVersion",
    "containerImage",
    "headless",
    "timestamp",
    "sampleCount",
    "platform",
    "release",
    "arch"
  ]) {
    assert.match(runner, new RegExp(expected));
  }
});

test("attacker probe code does not use known forbidden inference APIs", () => {
  const attacker = read("attacker/server.js");
  const probeCode = attacker.slice(
    attacker.indexOf("function probeScript"),
    attacker.indexOf("function cp2Page")
  );
  for (const forbidden of [
    "response.url",
    "redirectedFrom",
    "getResponseHeader",
    "XMLHttpRequest",
    "observer",
    "/debug/events",
    "/health"
  ]) {
    assert.doesNotMatch(probeCode, new RegExp(forbidden.replaceAll(".", "\\.")));
  }
});

test("fetch audit runner writes measurement-first noise audit outputs", () => {
  const runner = read("browser-runner/fetch-audit.js");
  for (const expected of [
    "results\", \"fetch-audit",
    "fetch-audit-attacker-observed.json",
    "fetch-audit-ground-truth.json",
    "fetch-audit-debug-notes.json",
    "fetch-audit-noise-audit.json",
    "validation",
    "summary.md",
    "artificialNoise: false",
    "filteringApplied: false",
    "MYSTERY_STATE"
  ]) {
    assert.match(runner, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("navigation audit runner writes navigation oracle validation outputs", () => {
  const runner = read("browser-runner/navigation-audit.js");
  const classifier = read("browser-runner/navigation-classifier.js");
  const source = `${runner}\n${classifier}`;
  const dockerfile = read("browser-runner/Dockerfile");
  for (const expected of [
    "results\", \"navigation-audit",
    "navigation-audit-attacker-observed.json",
    "navigation-audit-debug-notes.json",
    "navigation-audit-navigation-diagnostics.json",
    "csp-form-action-top-level-navigation",
    "stableSingleNoViolationProbe",
    "mappingCorrect",
    "EXPECTED_NO_VIOLATION",
    "classification",
    "classifierVersion",
    "policyDiagnostics",
    "requestDiagnostics",
    "sessionCookiePresentOnVictimRequest",
    "ignoreHTTPSErrors",
    "popupBlockedRows",
    "popupOpened",
    "eventCount",
    "reportCount"
  ]) {
    assert.match(source, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(dockerfile, /COPY fetch-audit\.js/);
  assert.match(dockerfile, /COPY navigation-classifier\.js/);
  assert.match(dockerfile, /COPY navigation-audit\.js/);
});

function rowsFor(mapping) {
  const states = ["guest", "user", "admin"];
  const probes = ["probe-a", "probe-b", "probe-c", "probe-d"];
  const rows = [];
  for (const state of states) {
    for (const probeId of probes) {
      const missing = mapping[state] === probeId;
      rows.push({
        state,
        probeId,
        navigation: { status: missing ? "timeout" : "csp-violation-before-navigation", popupOpened: true },
        cspEvent: { status: missing ? "missing" : "present", count: missing ? 0 : 1 },
        cspReport: { status: "missing", count: 0 }
      });
    }
  }
  return rows;
}

test("navigation classifier rejects all-present and all-missing no-signal matrices", () => {
  const states = ["guest", "user", "admin"];
  const probes = ["probe-a", "probe-b", "probe-c", "probe-d"];
  const allPresent = states.flatMap((state) => probes.map((probeId) => ({
    state,
    probeId,
    navigation: { status: "csp-violation-before-navigation", popupOpened: true },
    cspEvent: { status: "present", count: 1 },
    cspReport: { status: "missing", count: 0 }
  })));
  const allMissing = states.flatMap((state) => probes.map((probeId) => ({
    state,
    probeId,
    navigation: { status: "timeout", popupOpened: true },
    cspEvent: { status: "missing", count: 0 },
    cspReport: { status: "missing", count: 0 }
  })));

  const presentResult = classifyMatrix(allPresent, "insecure");
  const missingResult = classifyMatrix(allMissing, "insecure");

  assert.equal(presentResult.pass, false);
  assert.equal(missingResult.pass, false);
  assert.ok(presentResult.diagnostics.every((item) => item.reason === "all-probes-present"));
  assert.ok(missingResult.diagnostics.every((item) => item.reason === "all-probes-missing"));
});

test("navigation classifier accepts expected insecure mapping and rejects wrong probe", () => {
  const correct = classifyMatrix(rowsFor({
    guest: "probe-a",
    user: "probe-b",
    admin: "probe-c"
  }), "insecure");
  const wrong = classifyMatrix(rowsFor({
    guest: "probe-b",
    user: "probe-b",
    admin: "probe-c"
  }), "insecure");

  assert.equal(correct.pass, true);
  assert.equal(correct.reason, "insecure-expected-role-probe-mapping");
  assert.equal(wrong.pass, false);
  assert.equal(wrong.diagnostics[0].classification, "wrong-probe-signal");
});

test("navigation classifier accepts secure collapse and rejects role-specific leak", () => {
  const landing = classifyMatrix(rowsFor({
    guest: "probe-d",
    user: "probe-d",
    admin: "probe-d"
  }), "secure");
  const leak = classifyMatrix(rowsFor({
    guest: "probe-a",
    user: "probe-b",
    admin: "probe-c"
  }), "secure");

  assert.equal(landing.pass, true);
  assert.equal(landing.reason, "secure-landing-baseline");
  assert.equal(leak.pass, false);
  assert.equal(leak.reason, "secure-role-specific-leak");
});

test("fetch audit raw rows include required measurement fields", () => {
  const runner = read("browser-runner/fetch-audit.js");
  for (const required of [
    "sampleId",
    "probeId",
    "requestId",
    "cspEventStatus",
    "fetchOutcome",
    "elapsedMs",
    "blockedUriCount",
    "rawNote"
  ]) {
    assert.match(runner, new RegExp(required));
  }
  assert.match(runner, /validationOnly: true/);
  assert.doesNotMatch(runner, /Math\.random/);
  assert.doesNotMatch(runner, /synthetic/i);
});

test("CP2 attacker source keeps state setup and ground truth out of attacker code", () => {
  const attacker = read("attacker/server.js");
  for (const forbidden of [
    "/login",
    "/logout",
    "/redirect",
    "/session/state",
    "/debug/setup",
    "/debug/events",
    "observer:3000/events",
    "request.redirectedFrom",
    "response.url()"
  ]) {
    assert.doesNotMatch(attacker, new RegExp(forbidden.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(attacker, /CSP/);
  assert.match(attacker, /Validation \/ not attacker-visible/);
  assert.match(attacker, /Raw Observations Only/);
  assert.match(attacker, /csp-form-action-top-level-navigation/);
  assert.match(attacker, /cp2-reference/);
  assert.doesNotMatch(attacker, /Inferred target/);
  assert.doesNotMatch(attacker, /Confidence/);
  assert.doesNotMatch(attacker, /Noise/);
});

test("guide documents debug endpoint boundaries", () => {
  const guide = read("guide.md");
  assert.match(guide, /Validation Boundaries/);
  assert.match(guide, /validation\s+evidence, never an attacker oracle/i);
  assert.match(guide, /Job019/);
  assert.match(guide, /Job020/);
  assert.match(guide, /capacity-calibration-failed/);
  assert.match(guide, /paper-140-http/);
  assert.match(guide, /CP2c redirect inference remains blocked/i);
  assert.match(guide, /attacker-origin browser behavior/);
});

test("docs explain CP3 core fix is topology unification", () => {
  const guide = read("guide.md");
  const cp3 = read("docs/CP3.md");
  const defense = read("docs/defense.md");
  for (const content of [guide, cp3, defense]) {
    assert.match(content, /core fix is removing secret-dependent redirect topology/i);
    assert.match(content, /headers are\s+supporting mitigations/i);
  }
  assert.match(defense, /LAB_MODE=secure/);
});

test("CP1 doc teaches insecure state-dependent Location headers", () => {
  const cp1 = read("docs/CP1.md");
  assert.match(cp1, /Location/);
  assert.match(cp1, /maya \/ maya123/);
  assert.match(cp1, /alex \/ alex123/);
  assert.match(cp1, /sam\s+\/ sam123/);
  assert.match(cp1, /Do not check debug events until after filling your table/);
  assert.match(cp1, /secret state selects a different redirect topology/i);
  assert.doesNotMatch(cp1, /\/redirect/);
  assert.doesNotMatch(cp1, /guest -> http:\/\/guest\.lab08\.test:8080\/landing/);
  assert.doesNotMatch(cp1, /user\s+-> http:\/\/user\.lab08\.test:8080\/landing/);
  assert.doesNotMatch(cp1, /admin -> http:\/\/admin\.lab08\.test:8080\/landing/);
});

test("CP2 docs record rejected oracle and current capacity/ordering status", () => {
  const cp2 = read("docs/CP2.md");
  const reasoning = read("cp/cp2_guide.md");
  for (const content of [cp2, reasoning]) {
    assert.match(content, /Job019/);
    assert.match(content, /form-action/);
    assert.match(content, /negative control/i);
    assert.match(content, /Job020/);
    assert.match(content, /16--320/);
    assert.match(content, /capacity-calibration-failed/);
    assert.match(content, /CP2b[\s\S]*CP2c/i);
    assert.match(content, /RUNNER_MODE=pool-calibration/);
    assert.match(content, /results\/pool-calibration\/summary\.md/);
    assert.match(content, /results\/pool-calibration\/result\.json/);
    assert.match(content, /not.*role inference/i);
  }
  assert.doesNotMatch(cp2, /primary CP2 path/i);
  assert.match(cp2, /fetch\/connect-src comparison/i);
  for (const forbidden of [
    "/debug/events",
    "observer\\s+`?/events",
    "/health",
    "proxy logs",
    "Playwright network events",
    "response.url()",
    "request.redirectedFrom()",
    "cross-origin body"
  ]) {
    const pattern = forbidden.includes("\\s+")
      ? forbidden
      : forbidden.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(cp2, new RegExp(pattern, "i"));
  }
});

test("CP2 guide and report require an evidence status record", () => {
  const guide = read("cp/cp2_guide.md");
  const report = read("report.md");
  assert.match(guide, /CP2 Feasibility Reasoning Guide/);
  assert.match(guide, /separator iframe never remained pending/i);
  assert.match(guide, /not as a no-signal role\s+result/i);
  assert.match(guide, /not.*role inference/i);
  assert.match(report, /CP2 Evidence Status/i);
  assert.match(report, /Job019/);
  assert.match(report, /capacity-calibration-failed/);
  assert.match(report, /dynamic-or-inconclusive/);
  assert.match(report, /paper-140-http/);
  assert.match(report, /CP2c\s+remains blocked/i);
  assert.match(report, /CP3 secure collapse comparison/i);
});

test("CP2 doc preserves validation-only source boundaries", () => {
  const cp2 = read("docs/CP2.md");
  assert.match(cp2, /SameSite=Lax/);
  for (const forbidden of [
    "/debug/events",
    "observer\\s+`?/events",
    "/health",
    "proxy logs",
    "Playwright network events",
    "response.url()",
    "request.redirectedFrom()",
    "cross-origin body"
  ]) {
    const pattern = forbidden.includes("\\s+")
      ? forbidden
      : forbidden.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(cp2, new RegExp(pattern, "i"));
  }
});

test("CP3 and defense docs require secure redirects to landing", () => {
  for (const content of [read("docs/CP3.md"), read("docs/defense.md")]) {
    assert.match(content, /https:\/\/landing\.lab08\.test/);
    assert.match(content, /training account|provided account/i);
    assert.match(content, /Role-specific|training content/);
  }
});

test("glossary defines checkpoint vocabulary", () => {
  const glossary = read("glossary.md");
  for (const term of [
    "XS-Leak",
    "Oracle",
    "Attacker-origin signal",
    "CSP violation event",
    "Redirect topology",
    "Ground truth",
    "Negative control",
    "Secure mode"
  ]) {
    assert.match(glossary, new RegExp(`\\*\\*${term}\\*\\*`));
  }
});

test("setup and helper script document local commands without auto-starting services", () => {
  const setup = read("setup-lap-env.md");
  const script = read("script.sh");
  for (const content of [setup, script]) {
    assert.match(content, /docker compose up --build victim redirect-targets attacker observer proxy browser/);
    assert.match(content, /docker-compose\.secure\.yml/);
    assert.match(content, /SAMPLE_COUNT=3 docker compose --profile runner run --rm browser-runner/);
    assert.match(content, /RUNNER_MODE=fetch-audit SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner/);
    assert.match(content, /RUNNER_MODE=pool-calibration docker compose --profile runner run --build --rm browser-runner/);
    assert.match(content, /results\/pool-calibration\/summary\.md/);
    assert.match(content, /results\/pool-calibration\/result\.json/);
    assert.match(content, /results\/fetch-matrix\/summary\.md/);
  }
  assert.match(setup, /127\.0\.0\.1:6080/);
  assert.match(setup, /127\.0\.0\.1:9222/);
  assert.match(setup, /results\/fetch-audit\/summary\.md/);
  assert.match(script, /prints commands only/i);
});

test("victim documents CP1 setup without adding attacker inference workflow", () => {
  const victim = read("victim/server.js");
  assert.match(victim, /Lab08 Victim Login/);
  assert.match(victim, /Open victim entrypoint/);
  assert.match(victim, /Lab08 Debug Setup/);
  assert.doesNotMatch(victim, /Trigger \/redirect/);
  assert.doesNotMatch(victim, /connection-pool reproduction/i);
});

test("attacker and runners use victim entrypoint for probes", () => {
  const attacker = read("attacker/server.js");
  const baseline = read("browser-runner/baseline-runner.js");
  const fetchMatrix = read("browser-runner/fetch-matrix.js");
  const fetchAudit = read("browser-runner/fetch-audit.js");
  for (const content of [attacker, baseline, fetchMatrix, fetchAudit]) {
    assert.doesNotMatch(content, /\/redirect\?rid/);
  }
  assert.match(attacker, /victimUrl[\s\S]*https:\/\/victim\.lab08\.test\//);
  assert.match(baseline, /victimEndpoint: "\/"/);
  assert.match(fetchMatrix, /victimEndpoint: "\/"/);
  assert.match(fetchAudit, /victimEndpoint: "\/"/);
  assert.match(baseline, /prepareVictimSession\(context/);
  assert.match(fetchMatrix, /prepareVictimSession\(context/);
  assert.match(fetchAudit, /prepareVictimSession\(context/);
});

test("proxy routes HTTPS fake domains and keeps observer internal", () => {
  const proxy = read("infra/nginx.conf");
  assert.match(proxy, /listen 443 ssl/);
  assert.match(proxy, /validation\/proxy-status/);
  assert.match(proxy, /stub_status/);
  assert.match(proxy, /ssl_certificate \/etc\/lab08-certs\/connection-pool\.crt/);
  for (const host of [
    "victim.lab08.test",
    "attacker.evil.test",
    "attacker.lab08.test",
    "guest.lab08.test",
    "user.lab08.test",
    "admin.lab08.test",
    "landing.lab08.test"
  ]) {
    assert.match(proxy, new RegExp(host.replaceAll(".", "\\.")));
  }
  for (const port of ["5008", "5108", "5208", "5308", "5408", "5508"]) {
    assert.doesNotMatch(proxy, new RegExp(`listen ${port}`));
  }
  assert.doesNotMatch(proxy, /observer\.lab08\.test/);
});

test("CP0 defines wildcard DNS, direct H1 routing, and an environment audit", () => {
  const compose = read("docker-compose.yml");
  const corefile = read("dns/Corefile");
  const certs = read("certs/generate-certs.sh");
  const proxy = read("infra/nginx.conf");
  const proxyEntrypoint = read("infra/entrypoint.sh");
  const browser = read("browser/start-browser.sh");
  const runner = read("browser-runner/runner.js");
  const audit = read("browser-runner/environment-audit.js");

  assert.match(compose, /\bdns:/);
  assert.match(compose, /172\.28\.0\.53/);
  assert.match(compose, /172\.28\.0\.10/);
  for (const coreDnsToken of ["attacker\\.test", "victim\\.test", "pool\\.attacker\\.test"]) {
    assert.ok(corefile.includes(coreDnsToken), `CoreDNS should route ${coreDnsToken}`);
  }
  for (const san of ["attacker.test", "*.victim.test", "*.pool.attacker.test"]) {
    assert.match(certs, new RegExp(san.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  for (const host of ["attacker.test", "auth.victim.test", "admin.victim.test", "app.victim.test", "portal.victim.test"]) {
    assert.match(proxy, new RegExp(host.replaceAll(".", "\\.")));
  }
  assert.match(proxy, /listen 443 ssl/);
  assert.doesNotMatch(proxy, /listen 443 ssl http2/);
  assert.match(browser, /--disable-quic/);
  assert.doesNotMatch(browser, /--proxy-server/);
  assert.match(runner, /environment-audit/);
  assert.match(proxyEntrypoint, /connection-pool\.crt/);
  assert.match(proxyEntrypoint, /connection-pool\.key/);
  for (const expected of ["Network.responseReceived", "Network.requestWillBeSent", "redirectResponse", "remoteIPAddress", "containerImageDigest", "chromiumHttp11Only", "chromiumDirectRouting", "crossSiteNavigation"]) {
    assert.match(audit, new RegExp(expected));
  }
  assert.doesNotMatch(audit, /directRouting:\s*true/);
});

test("CP2a keeps pool calibration attacker-owned and validation-separated", () => {
  const compose = read("docker-compose.yml");
  const proxy = read("infra/nginx.conf");
  const attacker = read("attacker/server.js");
  const runner = read("browser-runner/pool-calibration.js");
  const pool = read("pool-server/server.js");

  assert.match(compose, /pool-server/);
  assert.match(proxy, /pool-server/);
  assert.match(attacker, /runPoolCapacityTrial/);
  assert.match(attacker, /mode: "no-cors"/);
  assert.match(attacker, /separator/);
  assert.match(runner, /results", "pool-calibration/);
  assert.match(runner, /capacity-calibration-failed/);
  assert.match(read("browser-runner/runner.js"), /pool-calibration"\)\.main/);
  assert.match(runner, /controlled-slot-boundary-unresolved/);
  assert.match(runner, /validationOnly/);
  assert.match(runner, /verificationTrials/);
  assert.doesNotMatch(runner, /victim\.test/);
  assert.doesNotMatch(runner, /observer/);
  for (const route of ["/hold", "/separator", "/clock", "/validation/snapshot"]) {
    assert.match(pool, new RegExp(route.replaceAll("/", "\\/")));
  }
  assert.match(pool, /MAX_ACTIVE_HOLDS/);
  assert.match(pool, /res\.on\("close"/);
});

test("threshold search keeps attacker-visible and validation-only artifacts separate", () => {
  const runner = read("browser-runner/pool-threshold-search.js");
  const compose = read("docker-compose.yml");
  assert.match(runner, /attacker-observed\.json/);
  assert.match(runner, /validationOnly/);
  assert.match(runner, /proxyPreflightHealthy/);
  assert.match(runner, /proxyResponse\.status === 200/);
  assert.match(compose, /THRESHOLD_SESSION_IDS/);
});

test("browser service provides noVNC and DevTools primary workflow", () => {
  const dockerfile = read("browser/Dockerfile");
  const startScript = read("browser/start-browser.sh");
  for (const expected of ["xvfb", "x11vnc", "novnc", "websockify", "socat", "libnss3-tools"]) {
    assert.match(dockerfile, new RegExp(expected));
  }
  assert.match(dockerfile, /playwright@1\.61\.0/);
  assert.match(dockerfile, /PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1/);
  assert.match(startScript, /chromium\.executablePath/);
  assert.match(startScript, /Could not locate a Chromium executable/);
  assert.match(startScript, /certutil -A/);
  assert.match(startScript, /lab08-local-ca/);
  assert.match(startScript, /vnc\.html\?host=127\.0\.0\.1&port=6080&autoconnect=1/);
  assert.match(startScript, /TCP-LISTEN:9222/);
  assert.match(startScript, /TCP:127\.0\.0\.1:9223/);
  assert.match(startScript, /remote-debugging-address=127\.0\.0\.1/);
  assert.match(startScript, /remote-debugging-port=9223/);
  assert.match(startScript, /remote-allow-origins='\*'/);
  assert.match(startScript, /--disable-popup-blocking/);
  assert.match(startScript, /https:\/\/auth\.victim\.test\//);
  assert.match(startScript, /https:\/\/attacker\.test\//);
});

test("job018 research report files exist", () => {
  const repoRoot = path.resolve(root, "..", "..");
  for (const relativePath of [
    "context/research/job018/job018.md",
    "context/research/job018/sources.md",
    "context/research/job018/adoption.md",
    "context/research/job018/validate.md"
  ]) {
    assert.ok(fs.existsSync(path.join(repoRoot, relativePath)), `${relativePath} should exist`);
  }
});

test("redirect target dashboard separates service logic, template data, and css", () => {
  const server = read("redirect-targets/server.js");
  const template = read("redirect-targets/dashboard-template.js");
  const portalData = read("redirect-targets/portal-data.js");
  const css = read("redirect-targets/public/dashboard.css");
  const dockerfile = read("redirect-targets/Dockerfile");

  assert.doesNotMatch(server, /<style>/);
  assert.doesNotMatch(server, /Guest Portal/);
  assert.match(server, /require\("\.\/dashboard-template"\)/);
  assert.match(server, /require\("\.\/portal-data"\)/);
  assert.match(template, /\/assets\/dashboard\.css/);
  assert.match(portalData, /Guest Portal/);
  assert.match(portalData, /User Portal/);
  assert.match(portalData, /Admin Portal/);
  assert.match(css, /--accent/);
  assert.match(css, /\.grid/);
  assert.match(dockerfile, /COPY dashboard-template\.js/);
  assert.match(dockerfile, /COPY portal-data\.js/);
  assert.match(dockerfile, /COPY public \.\/public/);
});

test("runner summary separates attacker, ground truth, and excluded data", () => {
  const runner = read("browser-runner/baseline-runner.js");
  assert.match(runner, /What The Attacker Could Observe/);
  assert.match(runner, /What Only The Observer Or Harness Could Observe/);
  assert.match(runner, /What Was Excluded From Inference/);
});

test("fetch matrix runner preserves claim boundary and required evidence list", () => {
  const runner = read("browser-runner/fetch-matrix.js");
  assert.match(runner, /not a claim that Chrome connection-pool prioritization was reproduced/i);
  for (const expected of [
    "raw/attacker-observed/fetch-matrix-attacker-observed.json",
    "raw/ground-truth/fetch-matrix-ground-truth.json",
    "raw/debug-trace/fetch-matrix-debug-notes.json",
    "browser-metadata.json"
  ]) {
    assert.match(runner, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});
