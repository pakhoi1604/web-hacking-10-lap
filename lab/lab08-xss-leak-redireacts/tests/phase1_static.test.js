const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("phase7 student documentation set exists", () => {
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
    "attacker.lab08.test",
    "guest.lab08.test",
    "user.lab08.test",
    "admin.lab08.test",
    "landing.lab08.test"
  ]) {
    assert.match(compose, new RegExp(host.replaceAll(".", "\\.")));
  }
});

test("compose defines phase2 observer and localhost attacker port", () => {
  const compose = read("docker-compose.yml");
  assert.match(compose, /\bobserver:/);
  for (const port of ["5008", "5108", "5208", "5308", "5408", "5508"]) {
    assert.match(compose, new RegExp(`127\\.0\\.0\\.1:${port}:${port}`));
  }
  assert.doesNotMatch(compose, /127\.0\.0\.1:8080:8080/);
});

test("secure compose overlay enables CP3 secure mode", () => {
  const secureCompose = read("docker-compose.secure.yml");
  assert.match(secureCompose, /LAB_MODE=secure/);
});

test("runner writes the required phase1 output files", () => {
  const runner = read("browser-runner/phase1.js");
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

test("phase5 runner writes reproducible harness outputs", () => {
  const runner = read("browser-runner/phase5.js");
  for (const expected of [
    "results\", \"phase5",
    "raw\", \"attacker-observed",
    "raw\", \"ground-truth",
    "raw\", \"debug-trace",
    "phase5-attacker-observed.json",
    "phase5-ground-truth.json",
    "phase5-debug-notes.json",
    "browser-metadata.json",
    "summary.md"
  ]) {
    assert.match(runner, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("phase5 samples include required recovery identifiers", () => {
  const runner = read("browser-runner/phase5.js");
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

test("phase5 metadata records browser and container conditions", () => {
  const runner = read("browser-runner/phase5.js");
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

test("phase8 runner writes measurement-first noise audit outputs", () => {
  const runner = read("browser-runner/phase8.js");
  for (const expected of [
    "results\", \"phase8",
    "phase8-attacker-observed.json",
    "phase8-ground-truth.json",
    "phase8-debug-notes.json",
    "phase8-noise-audit.json",
    "validation",
    "summary.md",
    "artificialNoise: false",
    "filteringApplied: false",
    "MYSTERY_STATE"
  ]) {
    assert.match(runner, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("phase8 raw rows include required measurement fields", () => {
  const runner = read("browser-runner/phase8.js");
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
  assert.doesNotMatch(attacker, /Inferred target/);
  assert.doesNotMatch(attacker, /Confidence/);
  assert.doesNotMatch(attacker, /Noise/);
});

test("guide documents debug endpoint boundaries", () => {
  const guide = read("guide.md");
  assert.match(guide, /Validation Boundaries/);
  assert.match(guide, /not attacker\s+signals/);
  assert.match(guide, /must not be used as the CP2 oracle/);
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

test("CP2 doc preserves attacker-visible and forbidden-source boundaries", () => {
  const cp2 = read("docs/CP2.md");
  assert.match(cp2, /securitypolicyviolation/);
  assert.match(cp2, /attacker-origin JavaScript/);
  assert.match(cp2, /entrypoint `\/`/);
  assert.match(cp2, /same Playwright browser context/);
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
  assert.match(cp2, /not a claim\s+that Chrome connection-pool prioritization was reproduced/i);
  assert.match(cp2, /Raw Observations Only/);
  assert.match(cp2, /no synthetic noise is added/i);
  assert.match(cp2, /filtering rules are deferred/i);
});

test("CP2 guide and report require raw distribution reasoning", () => {
  const guide = read("cp/cp2_guide.md");
  const report = read("report.md");
  assert.match(guide, /raw distributions/i);
  assert.match(guide, /no synthetic noise is added/i);
  assert.match(guide, /filtering rules are deferred/i);
  assert.doesNotMatch(guide, /mystery.*admin/i);
  assert.match(report, /CP2 raw signal summary/i);
  assert.match(report, /grouped distributions/i);
  assert.match(report, /observed noise/i);
  assert.match(report, /Filtering decision/i);
  assert.match(report, /CP3 secure collapse comparison/i);
});

test("CP3 and defense docs require secure redirects to landing", () => {
  for (const content of [read("docs/CP3.md"), read("docs/defense.md")]) {
    assert.match(content, /127\.0\.0\.1:5508/);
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
    assert.match(content, /docker compose up --build victim redirect-targets attacker observer proxy/);
    assert.match(content, /docker-compose\.secure\.yml/);
    assert.match(content, /SAMPLE_COUNT=3 docker compose --profile runner run --rm browser-runner/);
    assert.match(content, /PHASE=phase8 SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner/);
    assert.match(content, /results\/phase5\/summary\.md/);
  }
  assert.match(setup, /results\/phase8\/summary\.md/);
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
  const phase1 = read("browser-runner/phase1.js");
  const phase5 = read("browser-runner/phase5.js");
  const phase8 = read("browser-runner/phase8.js");
  for (const content of [attacker, phase1, phase5, phase8]) {
    assert.doesNotMatch(content, /\/redirect\?rid/);
  }
  assert.match(attacker, /victimUrl[\s\S]*5008\/"/);
  assert.match(phase1, /victimEndpoint: "\/"/);
  assert.match(phase5, /victimEndpoint: "\/"/);
  assert.match(phase8, /victimEndpoint: "\/"/);
  assert.match(phase1, /prepareVictimSession\(context/);
  assert.match(phase5, /prepareVictimSession\(context/);
  assert.match(phase8, /prepareVictimSession\(context/);
});

test("phase2 proxy routes localhost ports without exposing observer", () => {
  const proxy = read("infra/nginx.conf");
  for (const port of ["5008", "5108", "5208", "5308", "5408", "5508"]) {
    assert.match(proxy, new RegExp(`listen ${port}`));
  }
  for (const host of [
    "victim.lab08.test",
    "attacker.lab08.test",
    "guest.lab08.test",
    "user.lab08.test",
    "admin.lab08.test",
    "landing.lab08.test"
  ]) {
    assert.match(proxy, new RegExp(host.replaceAll(".", "\\.")));
  }
  assert.doesNotMatch(proxy, /observer\.lab08\.test/);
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
  const runner = read("browser-runner/phase1.js");
  assert.match(runner, /What The Attacker Could Observe/);
  assert.match(runner, /What Only The Observer Or Harness Could Observe/);
  assert.match(runner, /What Was Excluded From Inference/);
});

test("phase5 summary preserves claim boundary and required evidence list", () => {
  const summary = read("results/phase5/summary.md");
  assert.match(summary, /not a claim that Chrome connection-pool prioritization was reproduced/i);
  for (const expected of [
    "raw/attacker-observed/phase5-attacker-observed.json",
    "raw/ground-truth/phase5-ground-truth.json",
    "raw/debug-trace/phase5-debug-notes.json",
    "browser-metadata.json"
  ]) {
    assert.match(summary, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});
