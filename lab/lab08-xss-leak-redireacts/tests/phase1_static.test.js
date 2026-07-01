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
  for (const forbidden of [
    "response.url",
    "redirectedFrom",
    "getResponseHeader",
    "XMLHttpRequest"
  ]) {
    assert.doesNotMatch(attacker, new RegExp(forbidden.replaceAll(".", "\\.")));
  }
});

test("runner summary separates attacker, ground truth, and excluded data", () => {
  const runner = read("browser-runner/phase1.js");
  assert.match(runner, /What The Attacker Could Observe/);
  assert.match(runner, /What Only The Observer Or Harness Could Observe/);
  assert.match(runner, /What Was Excluded From Inference/);
});
