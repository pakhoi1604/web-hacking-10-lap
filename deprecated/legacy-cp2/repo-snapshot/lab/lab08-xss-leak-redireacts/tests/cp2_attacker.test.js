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

test("CP2 attacker page exposes navigation experiment controls and validation section", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  assert.equal(response.status, 200);
  assert.match(response.body, /Lab08 CP2 Student Attacker/);
  assert.match(response.body, /Samples/);
  assert.match(response.body, /Run navigation measurements/);
  assert.match(response.body, /Copy raw JSON/);
  assert.match(response.body, /Download raw JSON/);
  assert.match(response.body, /Raw Observations Only/);
  assert.match(response.body, /Validation \/ not attacker-visible/);
  assert.match(response.body, /top-level popup probes/);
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
  assert.match(response.body, /navigation row/);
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
  assert.match(response.body, /DevTools Protocol/);
  assert.match(response.body, /raw browser-visible navigation/);
});

test("CP2 reference page keeps fetch comparison separate from primary", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2-reference" });
  assert.equal(response.status, 200);
  assert.match(response.body, /Reference Attacker/);
  assert.match(response.body, /fetch\/connect-src comparison mode/);
  assert.match(response.body, /not the primary CP2 oracle/);
});

test("/probe-nav.html emits CSP with report-uri to attacker origin", async () => {
  const response = await invoke(attacker.handle, { url: "/probe-nav.html?probe=probe-a&rid=nav-test-1&victim=https://victim.lab08.test/" });
  assert.equal(response.status, 200);
  const csp = response.headers["Content-Security-Policy"] || "";
  assert.match(csp, /form-action/);
  assert.match(csp, /report-uri/);
  assert.match(csp, /csp-report/);
  assert.match(response.body, /securitypolicyviolation/);
  assert.match(response.body, /postMessage/);
});

test("/csp-report POST stores and GET returns reports by request id", async () => {
  const reportPayload = JSON.stringify({
    "csp-report": {
      "document-uri": "https://attacker.evil.test/probe-nav.html",
      "violated-directive": "form-action",
      "blocked-uri": "https://guest.lab08.test",
      "original-policy": "form-action https://victim.lab08.test https://guest.lab08.test"
    }
  });
  const postRes = await invoke(attacker.handle, {
    method: "POST",
    url: "/csp-report?rid=nav-test-2&probe=probe-b",
    body: reportPayload
  });
  assert.equal(postRes.status, 204);

  const getRes = await invoke(attacker.handle, {
    method: "GET",
    url: "/csp-report?rid=nav-test-2&probe=probe-b"
  });
  assert.equal(getRes.status, 200);
  const data = JSON.parse(getRes.body);
  assert.equal(data.requestId, "nav-test-2");
  assert.equal(data.probeId, "probe-b");
  assert.ok(data.reportCount > 0);
  assert.ok(Array.isArray(data.reports));
  assert.ok(data.reports[0]["blocked-uri"] === "https://guest.lab08.test" || data.reports[0]["blocked-uri"] === "guest.lab08.test");
});

test("/csp-report rejects non-JSON body gracefully", async () => {
  const postRes = await invoke(attacker.handle, {
    method: "POST",
    url: "/csp-report?rid=nav-test-3&probe=probe-c",
    body: "not json"
  });
  assert.equal(postRes.status, 204);
});

test("CP2 page records popup-blocked navigation outcome", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  assert.match(response.body, /popup-blocked/);
  assert.match(response.body, /popupOpened/);
  assert.match(response.body, /eventCount/);
  assert.match(response.body, /reportCount/);
  assert.match(response.body, /csp-report-received/);
});

test("CP2 page keeps report counters scoped inside each probe", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  assert.match(response.body, /lastReportCount/);
  assert.match(response.body, /lastReports/);
  assert.doesNotMatch(response.body, /reportCount:\s*reportCount\s*\|\|\s*0/);
});

test("/csp-report accepts reports-array style payloads", async () => {
  const reportPayload = JSON.stringify([
    {
      body: {
        "blocked-uri": "https://admin.lab08.test",
        "effective-directive": "form-action"
      }
    }
  ]);
  const postRes = await invoke(attacker.handle, {
    method: "POST",
    url: "/csp-report?rid=nav-test-array&probe=probe-c",
    body: reportPayload
  });
  assert.equal(postRes.status, 204);

  const getRes = await invoke(attacker.handle, {
    method: "GET",
    url: "/csp-report?rid=nav-test-array&probe=probe-c"
  });
  const data = JSON.parse(getRes.body);
  assert.equal(data.reportCount, 1);
  assert.equal(data.reports[0]["blocked-uri"], "https://admin.lab08.test");
});

test("CP2 page still hides role names and inference labels after changes", async () => {
  const response = await invoke(attacker.handle, { url: "/cp2" });
  for (const forbidden of [
    "Inferred target",
    "Confidence",
    "Noise",
    "Candidate hypotheses",
    "Policy allows",
    "support-case"
  ]) {
    assert.doesNotMatch(response.body, new RegExp(forbidden, "i"));
  }
  assert.match(response.body, /probe-a/);
  assert.match(response.body, /probe-b/);
  assert.match(response.body, /probe-c/);
  assert.match(response.body, /probe-d/);
});
