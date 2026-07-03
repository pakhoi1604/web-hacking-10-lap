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
  assert.match(response.body, /Run attacker experiment/);
  assert.match(response.body, /Attacker-observed result/);
  assert.match(response.body, /Raw attacker-observed signals/);
  assert.match(response.body, /Validation \/ not attacker-visible/);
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

test("CP2 inference uses attacker-observed CSP rows", () => {
  const rows = [
    { allow: "guest", signal: { fetchOutcome: "rejected", violations: [{ blockedURI: "http://user.lab08.test:8080" }] } },
    { allow: "user", signal: { fetchOutcome: "rejected", violations: [] } },
    { allow: "admin", signal: { fetchOutcome: "rejected", violations: [{ blockedURI: "http://user.lab08.test:8080" }] } },
    { allow: "landing", signal: { fetchOutcome: "rejected", violations: [{ blockedURI: "http://user.lab08.test:8080" }] } },
    { allow: "guest", signal: { fetchOutcome: "rejected", violations: [{ blockedURI: "http://user.lab08.test:8080" }] } },
    { allow: "user", signal: { fetchOutcome: "resolved", violations: [] } },
    { allow: "admin", signal: { fetchOutcome: "rejected", violations: [{ blockedURI: "http://user.lab08.test:8080" }] } },
    { allow: "landing", signal: { fetchOutcome: "rejected", violations: [{ blockedURI: "http://user.lab08.test:8080" }] } }
  ];
  const summary = attacker.summarizeCp2Rows(rows);
  assert.equal(summary.inferredTarget, "user");
  assert.equal(summary.confidence, 1);
  assert.equal(summary.noise, 0);
  assert.deepEqual(summary.scores, {
    guest: 0,
    user: 2,
    admin: 0,
    landing: 0
  });
});

test("CP2 inference returns unknown for ties or no clean winner", () => {
  const summary = attacker.summarizeCp2Rows([
    { allow: "guest", signal: { fetchOutcome: "resolved", violations: [] } },
    { allow: "user", signal: { fetchOutcome: "resolved", violations: [] } }
  ]);
  assert.equal(summary.inferredTarget, "unknown");
});
