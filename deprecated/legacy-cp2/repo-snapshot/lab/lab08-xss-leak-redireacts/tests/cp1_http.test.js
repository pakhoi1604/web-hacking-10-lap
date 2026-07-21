const assert = require("node:assert/strict");
const { Readable } = require("node:stream");
const test = require("node:test");

const victim = require("../victim/server");
const targets = require("../redirect-targets/server");
const accounts = [
  { username: "maya", password: "maya123", state: "guest" },
  { username: "alex", password: "alex123", state: "user" },
  { username: "sam", password: "sam123", state: "admin" }
];
const localTargets = {
  guest: "http://127.0.0.1:5208",
  user: "http://127.0.0.1:5308",
  admin: "http://127.0.0.1:5408",
  landing: "http://127.0.0.1:5508"
};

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

function cookieFrom(response) {
  return response.headers["Set-Cookie"] || response.headers["set-cookie"] || "";
}

async function login(username, password) {
  const body = new URLSearchParams({ username, password }).toString();
  const response = await invoke(victim.handle, {
    method: "POST",
    url: "/login",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body
  });
  return response;
}

test("CP1 login accounts redirect from victim entrypoint by cookie-backed session", async () => {
  await invoke(victim.handle, { method: "POST", url: "/debug/reset" });

  for (const account of accounts) {
    const loginResponse = await login(account.username, account.password);
    assert.equal(loginResponse.status, 302);
    assert.equal(loginResponse.headers.Location, "/");
    assert.match(cookieFrom(loginResponse), /lab08_session=/);
    assert.match(cookieFrom(loginResponse), /SameSite=Lax/);
    assert.match(cookieFrom(loginResponse), /HttpOnly/);

    const redirectResponse = await invoke(victim.handle, {
      method: "GET",
      url: `/?rid=test-${account.state}`,
      headers: { cookie: cookieFrom(loginResponse), host: "127.0.0.1:5008" }
    });
    assert.equal(redirectResponse.status, 302);
    assert.equal(
      redirectResponse.headers.Location,
      `${localTargets[account.state]}/landing?rid=test-${account.state}`
    );
  }

  const debugResponse = await invoke(victim.handle, { method: "GET", url: "/debug/events" });
  const debug = JSON.parse(debugResponse.body);
  const redirectEvents = debug.events.filter((event) => event.type === "redirect");
  assert.deepEqual(redirectEvents.map((event) => event.targetOrigin), [
    localTargets.guest,
    localTargets.user,
    localTargets.admin
  ]);
});

test("CP1 internal runner requests keep Docker-network target hostnames", async () => {
  const loginResponse = await login("maya", "maya123");
  const redirectResponse = await invoke(victim.handle, {
    method: "GET",
    url: "/?rid=internal-runner",
    headers: {
      cookie: cookieFrom(loginResponse),
      host: "victim.lab08.test:8080"
    }
  });
  assert.equal(redirectResponse.status, 302);
  assert.equal(
    redirectResponse.headers.Location,
    "http://guest.lab08.test:8080/landing?rid=internal-runner"
  );
});

test("CP1 HTTPS primary requests use secure Lax cookies and HTTPS targets", async () => {
  const loginResponse = await invoke(victim.handle, {
    method: "POST",
    url: "/login",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-proto": "https" },
    body: new URLSearchParams({ username: "alex", password: "alex123" }).toString()
  });
  assert.equal(loginResponse.status, 302);
  assert.equal(loginResponse.headers.Location, "/");
  assert.match(cookieFrom(loginResponse), /Secure/);
  assert.match(cookieFrom(loginResponse), /SameSite=Lax/);
  assert.match(cookieFrom(loginResponse), /HttpOnly/);

  const redirectResponse = await invoke(victim.handle, {
    method: "GET",
    url: "/?rid=https-primary",
    headers: {
      cookie: cookieFrom(loginResponse),
      host: "victim.lab08.test",
      "x-forwarded-proto": "https"
    }
  });
  assert.equal(redirectResponse.status, 302);
  assert.equal(
    redirectResponse.headers.Location,
    "https://user.lab08.test/landing?rid=https-primary"
  );
});

test("CP1 student UI uses login flow and does not reveal state or target", async () => {
  const home = await invoke(victim.handle, { method: "GET", url: "/" });
  assert.equal(home.status, 302);
  assert.equal(home.headers.Location, "/login");

  const loginPage = await invoke(victim.handle, { method: "GET", url: "/login" });
  assert.equal(loginPage.status, 200);
  assert.match(loginPage.body, /Lab08 Victim Login/);
  assert.match(loginPage.body, /maya/);
  assert.doesNotMatch(loginPage.headers["Content-Security-Policy"], /form-action 'self'/);
  assert.match(loginPage.headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.doesNotMatch(loginPage.body, /Current state/);
  assert.doesNotMatch(loginPage.body, /Current mode/);
  assert.doesNotMatch(loginPage.body, /Expected insecure target/);
  assert.doesNotMatch(loginPage.body, /guest\.lab08\.test/);
  assert.doesNotMatch(loginPage.body, /user\.lab08\.test/);
  assert.doesNotMatch(loginPage.body, /admin\.lab08\.test/);

  const loginResponse = await login("maya", "maya123");
  assert.equal(loginResponse.headers.Location, "/");
  assert.doesNotMatch(loginResponse.headers["Content-Security-Policy"], /form-action 'self'/);
  const sessionPage = await invoke(victim.handle, {
    method: "GET",
    url: "/session",
    headers: { cookie: cookieFrom(loginResponse), host: "127.0.0.1:5008" }
  });
  assert.equal(sessionPage.status, 200);
  assert.match(sessionPage.body, /Lab08 Victim Session/);
  assert.match(sessionPage.body, /Open victim entrypoint/);
  assert.doesNotMatch(sessionPage.body, /guest\.lab08\.test/);
  assert.doesNotMatch(sessionPage.body, /user\.lab08\.test/);
  assert.doesNotMatch(sessionPage.body, /admin\.lab08\.test/);

  const signedInEntrypoint = await invoke(victim.handle, {
    method: "GET",
    url: "/?rid=student-ui",
    headers: { cookie: cookieFrom(loginResponse), host: "127.0.0.1:5008" }
  });
  assert.equal(signedInEntrypoint.status, 302);
  assert.equal(
    signedInEntrypoint.headers.Location,
    "http://127.0.0.1:5208/landing?rid=student-ui"
  );
});

test("CP1 login rejects invalid credentials and logout expires session", async () => {
  const invalidResponse = await login("maya", "wrong");
  assert.equal(invalidResponse.status, 401);
  assert.doesNotMatch(cookieFrom(invalidResponse), /lab08_session=/);
  assert.doesNotMatch(invalidResponse.headers["Content-Security-Policy"], /form-action 'self'/);

  const loginResponse = await login("alex", "alex123");
  const logoutResponse = await invoke(victim.handle, {
    method: "POST",
    url: "/logout",
    headers: { cookie: cookieFrom(loginResponse) }
  });
  assert.equal(logoutResponse.status, 302);
  assert.equal(logoutResponse.headers.Location, "/login");
  assert.match(cookieFrom(logoutResponse), /lab08_session=;/);
  assert.match(cookieFrom(logoutResponse), /Max-Age=0/);
});

test("CP1 harness setup remains available outside student UI", async () => {
  delete process.env.SHOW_DEBUG_UI;
  const hiddenDebug = await invoke(victim.handle, { method: "GET", url: "/debug/setup" });
  assert.equal(hiddenDebug.status, 404);

  process.env.SHOW_DEBUG_UI = "1";
  const visibleDebug = await invoke(victim.handle, { method: "GET", url: "/debug/setup" });
  assert.equal(visibleDebug.status, 200);
  assert.match(visibleDebug.body, /Lab08 Debug Setup/);
  assert.match(visibleDebug.body, /Current state/);
  assert.match(visibleDebug.body, /Open victim entrypoint/);
  delete process.env.SHOW_DEBUG_UI;

  const formBody = new URLSearchParams({ state: "guest", mode: "insecure", returnTo: "/" }).toString();
  const formResponse = await invoke(victim.handle, {
    method: "POST",
    url: "/session/state",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: formBody
  });
  assert.equal(formResponse.status, 303);
  assert.equal(formResponse.headers.Location, "/");
  assert.match(cookieFrom(formResponse), /lab08_session=/);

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

test("CP3 secure mode unifies redirect topology for every state", async () => {
  await invoke(victim.handle, { method: "POST", url: "/debug/reset" });

  for (const account of accounts) {
    const body = new URLSearchParams({ state: account.state, mode: "secure" }).toString();
    const setResponse = await invoke(victim.handle, {
      method: "POST",
      url: "/session/state",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body
    });
    assert.equal(setResponse.status, 200);
    assert.match(setResponse.headers["Set-Cookie"], /SameSite=Lax/);
    assert.match(setResponse.headers["Set-Cookie"], /HttpOnly/);

    const redirectResponse = await invoke(victim.handle, {
      method: "GET",
      url: `/?rid=secure-${account.state}`,
      headers: { cookie: cookieFrom(setResponse), host: "127.0.0.1:5008" }
    });
    assert.equal(redirectResponse.status, 302);
    assert.equal(
      redirectResponse.headers.Location,
      `http://127.0.0.1:5508/landing?rid=secure-${account.state}`
    );
    assert.equal(redirectResponse.headers["Referrer-Policy"], "no-referrer");
    assert.match(redirectResponse.headers["Content-Security-Policy"], /frame-ancestors 'none'/);
    assert.equal(redirectResponse.headers["Cross-Origin-Opener-Policy"], "same-origin");
  }
});

test("legacy redirect endpoint is not the active student or attacker surface", async () => {
  const response = await invoke(victim.handle, { method: "GET", url: "/redirect" });
  assert.equal(response.status, 404);
});

test("CP3 role-specific behavior happens after common landing", async () => {
  const body = new URLSearchParams({ state: "admin", mode: "secure" }).toString();
  const setupResponse = await invoke(victim.handle, {
    method: "POST",
    url: "/session/state",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body
  });
  const roleResponse = await invoke(victim.handle, {
    method: "GET",
    url: "/role-area",
    headers: { cookie: cookieFrom(setupResponse) }
  });
  assert.equal(roleResponse.status, 200);
  assert.doesNotMatch(roleResponse.body, /Current state/);
  assert.doesNotMatch(roleResponse.body, /Current role/);
  assert.match(roleResponse.body, /Administrative training area/);
  assert.match(roleResponse.body, /after the common landing step/);
  assert.equal(roleResponse.headers["Cache-Control"], "no-store");
});

test("CP1 redirect targets keep headers aligned while rendering role-specific portals", async () => {
  const responses = [];
  const hosts = ["guest.lab08.test", "user.lab08.test", "admin.lab08.test", "landing.lab08.test"];
  for (const host of hosts) {
    responses.push(await invoke(targets.handle, {
      method: "GET",
      url: "/landing?rid=portal",
      headers: { host: `${host}:8080` }
    }));
  }

  const first = responses[0];
  for (const response of responses) {
    assert.equal(response.status, first.status);
    assert.equal(response.headers["Content-Type"], first.headers["Content-Type"]);
    assert.equal(response.headers["Cache-Control"], first.headers["Cache-Control"]);
    assert.equal(response.headers["Referrer-Policy"], first.headers["Referrer-Policy"]);
    assert.equal(response.headers["Content-Security-Policy"], first.headers["Content-Security-Policy"]);
    assert.equal(response.headers["Cross-Origin-Opener-Policy"], first.headers["Cross-Origin-Opener-Policy"]);
    assert.equal(response.headers["Cross-Origin-Resource-Policy"], first.headers["Cross-Origin-Resource-Policy"]);
    assert.equal(response.headers["X-Content-Type-Options"], first.headers["X-Content-Type-Options"]);
    assert.match(response.body, /Lab08 Training Dashboard/);
    assert.doesNotMatch(response.body, /maya|alex|sam/);
    assert.doesNotMatch(response.body, /Current state|Current role|Expected target/);
    assert.doesNotMatch(response.body, /guest\.lab08\.test|user\.lab08\.test|admin\.lab08\.test|landing\.lab08\.test/);
  }
  assert.match(responses[0].body, /Guest Portal/);
  assert.match(responses[1].body, /User Portal/);
  assert.match(responses[2].body, /Admin Portal/);
  assert.match(responses[3].body, /Landing Portal/);
  assert.notEqual(responses[0].body, responses[1].body);
  assert.notEqual(responses[1].body, responses[2].body);
  assert.notEqual(responses[2].body, responses[3].body);
  assert.equal(first.headers["Content-Type"], "text/html; charset=utf-8");
  assert.match(first.headers["Content-Security-Policy"], /style-src 'self'/);
  assert.doesNotMatch(first.headers["Content-Security-Policy"], /unsafe-inline/);
  assert.match(first.body, /\/assets\/dashboard\.css/);
  assert.doesNotMatch(first.body, /<style>/);
});

test("CP1 redirect target stylesheet is served separately", async () => {
  const response = await invoke(targets.handle, {
    method: "GET",
    url: "/assets/dashboard.css",
    headers: { host: "guest.lab08.test:8080" }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers["Content-Type"], "text/css; charset=utf-8");
  assert.match(response.body, /--accent/);
  assert.match(response.body, /\.grid/);
});
