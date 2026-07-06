const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const test = require("node:test");

const attacker = require("../attacker/server");

function invoke(handle, { method = "GET", url = "/", headers = {}, body = "" } = {}) {
  return new Promise((resolve, reject) => {
    const req = new Readable({
      read() {
        this.push(body);
        this.push(null);
      }
    });
    req.method = method;
    req.url = url;
    req.headers = headers;

    const res = {
      statusCode: 200,
      headers: {},
      body: "",
      writeHead(status, responseHeaders) {
        this.statusCode = status;
        this.headers = responseHeaders || {};
      },
      end(chunk = "") {
        this.body += chunk;
        resolve({
          status: this.statusCode,
          headers: this.headers,
          body: this.body
        });
      }
    };

    try {
      const result = handle(req, res);
      if (result && typeof result.catch === "function") {
        result.catch(reject);
      }
    } catch (error) {
      reject(error);
    }
  });
}

test("CP2 attacker page exposes experiment controls and labeled validation section", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  assert.equal(response.status, 200);
  assert.match(response.body, /Lab08 CP2 Attacker/);
  assert.match(response.body, /Samples/);
  assert.match(response.body, /Run raw measurement/);
  assert.match(response.body, /Copy raw JSON/);
  assert.match(response.body, /Download raw JSON/);
  assert.match(response.body, /Raw Observations Only/);
  assert.match(response.body, /Validation \/ not attacker-visible/);
});

test("CP2 attacker page does not expose inference labels or target names", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  for (const forbidden of [
    "Inferred target",
    "Confidence",
    "Noise",
    "Candidate hypotheses",
    "Policy allows",
    "support-case",
    "guest",
    "user",
    "admin",
    "landing"
  ]) {
    assert.doesNotMatch(response.body, new RegExp(forbidden, "i"));
  }
  assert.match(response.body, /probe-a/);
  assert.match(response.body, /probe-b/);
  assert.match(response.body, /probe-c/);
  assert.match(response.body, /probe-d/);
});

test("CP2 attacker page does not set victim state or read ground truth", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  for (const forbidden of [
    "/login",
    "/logout",
    "/redirect",
    "/session/state",
    "/debug/setup",
    "/debug/events",
    "observer:3000",
    "/events"
  ]) {
    assert.doesNotMatch(response.body, new RegExp(forbidden.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(response.body, /does not read observer logs/);
  assert.match(response.body, /Playwright network data/);
  assert.match(response.body, /credentials/);
  assert.match(response.body, /victim entrypoint/);
});
