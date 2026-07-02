const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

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
  assert.match(compose, /127\.0\.0\.1:5008:8080/);
  assert.match(compose, /127\.0\.0\.1:5108:8080/);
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

test("attacker probe code does not use known forbidden inference APIs", () => {
  const attacker = read("attacker/server.js");
  const probeCode = attacker.split("function handle")[0];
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

test("guide documents debug endpoint boundaries", () => {
  const guide = read("guide.md");
  assert.match(guide, /Debug and Ground Truth Endpoints/);
  assert.match(guide, /They are not part of the attacker model/);
  assert.match(guide, /using debug endpoints as the CP2 oracle/);
  assert.match(guide, /browser-exposed attacker-origin signals/);
});

test("victim documents CP1 setup without adding attacker inference workflow", () => {
  const victim = read("victim/server.js");
  assert.match(victim, /Lab08 CP1 Redirect Topology Setup/);
  assert.match(victim, /Trigger \/redirect/);
  assert.doesNotMatch(victim, /connection-pool reproduction/i);
});

test("phase2 proxy routes localhost ports without exposing observer", () => {
  const proxy = read("infra/server.js");
  assert.match(proxy, /127\.0\.0\.1:5008/);
  assert.match(proxy, /127\.0\.0\.1:5108/);
  assert.doesNotMatch(proxy, /observer\.lab08\.test/);
});

test("runner summary separates attacker, ground truth, and excluded data", () => {
  const runner = read("browser-runner/phase1.js");
  assert.match(runner, /What The Attacker Could Observe/);
  assert.match(runner, /What Only The Observer Or Harness Could Observe/);
  assert.match(runner, /What Was Excluded From Inference/);
});
