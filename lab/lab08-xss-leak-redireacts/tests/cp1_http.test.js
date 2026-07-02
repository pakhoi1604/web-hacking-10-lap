const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const test = require("node:test");

const victim = require("../victim/server");
const targets = require("../redirect-targets/server");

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

test("CP1 victim state controls insecure redirect Location host", async () => {
  await invoke(victim.handle, { method: "POST", url: "/debug/reset" });

  for (const state of ["guest", "user", "admin"]) {
    const body = new URLSearchParams({ state, mode: "insecure" }).toString();
    const setResponse = await invoke(victim.handle, {
      method: "POST",
      url: "/session/state",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body
    });
    assert.equal(setResponse.status, 200);

    const redirectResponse = await invoke(victim.handle, {
      method: "GET",
      url: `/redirect?rid=test-${state}`,
      headers: {}
    });
    assert.equal(redirectResponse.status, 302);
    assert.equal(
      redirectResponse.headers.Location,
      `http://${state}.lab08.test:8080/landing?rid=test-${state}`
    );
  }

  const debugResponse = await invoke(victim.handle, { method: "GET", url: "/debug/events" });
  const debug = JSON.parse(debugResponse.body);
  const redirectEvents = debug.events.filter((event) => event.type === "redirect");
  assert.deepEqual(redirectEvents.map((event) => event.targetHostname), [
    "guest.lab08.test",
    "user.lab08.test",
    "admin.lab08.test"
  ]);
});

test("CP1 victim supports form workflow and rejects invalid state", async () => {
  const home = await invoke(victim.handle, { method: "GET", url: "/" });
  assert.equal(home.status, 200);
  assert.match(home.body, /Lab08 CP1 Redirect Topology Setup/);

  const formBody = new URLSearchParams({ state: "guest", mode: "insecure", returnTo: "/" }).toString();
  const formResponse = await invoke(victim.handle, {
    method: "POST",
    url: "/session/state",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: formBody
  });
  assert.equal(formResponse.status, 303);
  assert.equal(formResponse.headers.Location, "/");

  const invalidBody = new URLSearchParams({ state: "owner", mode: "insecure" }).toString();
  const invalidResponse = await invoke(victim.handle, {
    method: "POST",
    url: "/session/state",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: invalidBody
  });
  assert.equal(invalidResponse.status, 400);
  assert.match(invalidResponse.body, /invalid state/);
});

test("CP1 control and secure compatibility redirect every state to landing", async () => {
  for (const mode of ["control", "secure"]) {
    for (const state of ["guest", "user", "admin"]) {
      assert.equal(victim.targetFor(mode, state), "landing.lab08.test");
    }
  }
});

test("CP1 redirect targets are uniform across state hostnames", async () => {
  const responses = [];
  for (const host of ["guest.lab08.test", "user.lab08.test", "admin.lab08.test", "landing.lab08.test"]) {
    responses.push(await invoke(targets.handle, {
      method: "GET",
      url: "/landing?rid=uniform",
      headers: { host: `${host}:8080` }
    }));
  }

  const first = responses[0];
  for (const response of responses) {
    assert.equal(response.status, first.status);
    assert.equal(response.headers["Content-Type"], first.headers["Content-Type"]);
    assert.equal(response.headers["Cache-Control"], first.headers["Cache-Control"]);
    assert.equal(response.headers["Referrer-Policy"], first.headers["Referrer-Policy"]);
    assert.equal(response.headers["X-Content-Type-Options"], first.headers["X-Content-Type-Options"]);
    assert.equal(response.body, first.body);
  }
});
