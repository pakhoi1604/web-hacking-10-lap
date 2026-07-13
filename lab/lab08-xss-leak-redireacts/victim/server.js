const http = require("http");
const { randomUUID } = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const OBSERVER_URL = process.env.OBSERVER_URL || "";
const STATES = new Set(["guest", "user", "admin"]);
const ACCOUNTS = new Map([
  ["maya", { password: "maya123", role: "guest" }],
  ["alex", { password: "alex123", role: "user" }],
  ["sam", { password: "sam123", role: "admin" }]
]);
const LOCAL_TARGETS = {
  guest: "http://127.0.0.1:5208",
  user: "http://127.0.0.1:5308",
  admin: "http://127.0.0.1:5408",
  landing: "http://127.0.0.1:5508"
};
const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff"
};
const LOGIN_HEADERS = {
  ...SECURITY_HEADERS,
  "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
};
const state = {
  current: "guest",
  mode: process.env.LAB_MODE || "insecure",
  events: [],
  sessions: new Map()
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sendHtml(res, status, body, headers = SECURITY_HEADERS) {
  res.writeHead(status, {
    ...headers,
    "Content-Type": "text/html; charset=utf-8",
  });
  res.end(body);
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(data);
}

function showDebugUi() {
  return ["1", "true", "yes"].includes(String(process.env.SHOW_DEBUG_UI || "").toLowerCase());
}

function parseCookies(header) {
  const cookies = new Map();
  for (const part of String(header || "").split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) cookies.set(name, decodeURIComponent(value));
  }
  return cookies;
}

function sessionCookie(token) {
  return `lab08_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`;
}

function secureSessionCookie(token) {
  return `lab08_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

function expiredSessionCookie() {
  return "lab08_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
}

function secureExpiredSessionCookie() {
  return "lab08_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

function cookieForRequest(req, token) {
  const scheme = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return scheme === "https" ? secureSessionCookie(token) : sessionCookie(token);
}

function expiredCookieForRequest(req) {
  const scheme = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return scheme === "https" ? secureExpiredSessionCookie() : expiredSessionCookie();
}

function createSession(role, username = "debug") {
  const token = randomUUID();
  state.sessions.set(token, {
    role,
    username,
    createdAt: new Date().toISOString()
  });
  return token;
}

function getSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.get("lab08_session");
  if (!token) return null;
  const session = state.sessions.get(token);
  if (!session || !STATES.has(session.role)) return null;
  return { token, ...session };
}

function roleFromRequest(req) {
  const session = getSession(req);
  return session ? session.role : state.current;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function targetFor(mode, victimState) {
  if (mode === "control" || mode === "secure") {
    return "landing.lab08.test";
  }
  return `${victimState}.lab08.test`;
}

function localTargetKey(mode, victimState) {
  if (mode === "control" || mode === "secure") {
    return "landing";
  }
  return victimState;
}

function isLocalhostVictimRequest(req) {
  const host = String(req.headers.host || "").toLowerCase();
  return host === "127.0.0.1:5008" || host === "localhost:5008";
}

function isHttpsVictimRequest(req) {
  return String(req.headers["x-forwarded-proto"] || "").toLowerCase() === "https";
}

function targetLocationForRequest(req, mode, victimState, requestId) {
  if (isLocalhostVictimRequest(req)) {
    const key = localTargetKey(mode, victimState);
    return {
      location: `${LOCAL_TARGETS[key]}/landing?rid=${encodeURIComponent(requestId)}`,
      targetHostname: new URL(LOCAL_TARGETS[key]).hostname,
      targetOrigin: LOCAL_TARGETS[key]
    };
  }
  const targetHostname = targetFor(mode, victimState);
  const targetOrigin = isHttpsVictimRequest(req)
    ? `https://${targetHostname}`
    : `http://${targetHostname}:8080`;
  return {
    location: `${targetOrigin}/landing?rid=${encodeURIComponent(requestId)}`,
    targetHostname,
    targetOrigin
  };
}

function roleFor(victimState) {
  return {
    guest: "Read-only training area",
    user: "Authenticated user training area",
    admin: "Administrative training area"
  }[victimState] || "Unknown training area";
}

function renderLogin(error = "") {
  const errorBlock = error ? `<p class="error">${escapeHtml(error)}</p>` : "";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Lab08 Login</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 760px; margin: 32px auto; line-height: 1.5; }
      code { background: #f4f4f4; padding: 2px 4px; border-radius: 4px; }
      .panel { border: 1px solid #ddd; border-radius: 6px; padding: 16px; margin: 16px 0; }
      .error { color: #9b1c1c; font-weight: 600; }
      button, input { font: inherit; padding: 8px 10px; }
      label { display: block; margin: 10px 0; }
      input { width: min(320px, 100%); box-sizing: border-box; display: block; }
    </style>
  </head>
  <body>
    <h1>Lab08 Victim Login</h1>
    <div class="panel">
      ${errorBlock}
      <form method="post" action="/login" autocomplete="on">
        <label>
          Username
          <input name="username" autocomplete="username" required>
        </label>
        <label>
          Password
          <input name="password" type="password" autocomplete="current-password" required>
        </label>
        <button type="submit">Log in</button>
      </form>
    </div>
    <div class="panel">
      <p>Training accounts:</p>
      <ul>
        <li><code>maya</code> / <code>maya123</code></li>
        <li><code>alex</code> / <code>alex123</code></li>
        <li><code>sam</code> / <code>sam123</code></li>
      </ul>
    </div>
  </body>
</html>`;
}

function renderSessionHome(session) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Lab08 Victim Session</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 760px; margin: 32px auto; line-height: 1.5; }
      code { background: #f4f4f4; padding: 2px 4px; border-radius: 4px; }
      .panel { border: 1px solid #ddd; border-radius: 6px; padding: 16px; margin: 16px 0; }
      a.button, button { display: inline-block; margin: 8px 8px 0 0; padding: 8px 12px; border: 1px solid #333; border-radius: 4px; background: #fff; color: #111; text-decoration: none; cursor: pointer; font: inherit; }
      form { display: inline; }
    </style>
  </head>
  <body>
    <h1>Lab08 Victim Session</h1>
    <div class="panel">
      <p>Signed in as <code>${escapeHtml(session.username)}</code>.</p>
      <a class="button" href="/">Open victim entrypoint</a>
      <a class="button" href="/role-area">Open role area</a>
      <form method="post" action="/logout">
        <button type="submit">Log out</button>
      </form>
    </div>
  </body>
</html>`;
}

function renderDebugSetup() {
  const target = targetFor(state.mode, state.current);
  const options = ["guest", "user", "admin"].map((name) => {
    const checked = state.current === name ? " checked" : "";
    return `<label><input type="radio" name="state" value="${name}"${checked}> ${name}</label>`;
  }).join("\n            ");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Lab08 Debug Setup</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 860px; margin: 32px auto; line-height: 1.5; }
      code, pre { background: #f4f4f4; padding: 2px 4px; border-radius: 4px; }
      .panel { border: 1px solid #ddd; border-radius: 6px; padding: 16px; margin: 16px 0; }
      button, a.button { display: inline-block; margin-top: 8px; padding: 8px 12px; border: 1px solid #333; border-radius: 4px; background: #fff; color: #111; text-decoration: none; cursor: pointer; }
      label { display: block; margin: 6px 0; }
    </style>
  </head>
  <body>
    <h1>Lab08 Debug Setup</h1>
    <div class="panel">
      <p><strong>Current state:</strong> <code>${escapeHtml(state.current)}</code></p>
      <p><strong>Current mode:</strong> <code>${escapeHtml(state.mode)}</code></p>
      <p><strong>Expected insecure target:</strong> <code>${escapeHtml(target)}</code></p>
    </div>
    <div class="panel">
      <form method="post" action="/session/state">
        <fieldset>
          <legend>Set fake victim state</legend>
          ${options}
        </fieldset>
        <input type="hidden" name="mode" value="insecure">
        <input type="hidden" name="returnTo" value="/">
        <button type="submit">Set state</button>
      </form>
    </div>
    <div class="panel">
      <a class="button" href="/">Open victim entrypoint</a>
      <p>For CP1 verification, inspect the <code>Location</code> response header and compare it with <code>/debug/events</code> or observer ground truth after the experiment.</p>
    </div>
    <div class="panel">
      <a class="button" href="/role-area">Open role area after landing</a>
      <p>In secure mode, role-specific behavior belongs after the common landing redirect, not in the redirect target hostname.</p>
    </div>
    <div class="panel">
      <a href="/debug/events">View victim debug events</a>
      <form method="post" action="/debug/reset">
        <input type="hidden" name="returnTo" value="/">
        <button type="submit">Reset victim debug events</button>
      </form>
    </div>
  </body>
</html>`;
}

function record(event) {
  const entry = {
    timestamp: new Date().toISOString(),
    service: "victim",
    ...event
  };
  state.events.push(entry);
  if (state.events.length > 1000) {
    state.events.shift();
  }
  sendObserverEvent(entry);
}

function redirectHeaders(extra = {}) {
  return {
    ...SECURITY_HEADERS,
    ...extra
  };
}

function sendObserverEvent(event) {
  if (!OBSERVER_URL) return;
  try {
    const observerUrl = new URL(OBSERVER_URL);
    const data = JSON.stringify(event);
    const request = http.request({
      method: "POST",
      hostname: observerUrl.hostname,
      port: observerUrl.port || 80,
      path: `${observerUrl.pathname}${observerUrl.search}`,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(data)
      },
      timeout: 500
    });
    request.on("error", () => {});
    request.on("timeout", () => request.destroy());
    request.end(data);
  } catch (error) {
    // Observer delivery must not affect victim behavior.
  }
}

async function handle(req, res) {
  const url = new URL(req.url, "http://victim.lab08.test");

  if (req.method === "GET" && url.pathname === "/") {
    const session = getSession(req);
    if (!session) {
      res.writeHead(302, {
        ...redirectHeaders(),
        Location: "/login"
      });
      res.end();
      return;
    }
    const requestId = url.searchParams.get("rid") || randomUUID();
    const redirectTarget = targetLocationForRequest(req, state.mode, session.role, requestId);
    record({
      type: "redirect",
      requestId,
      victimState: session.role,
      sessionCookiePresent: Boolean(parseCookies(req.headers.cookie).get("lab08_session")),
      sessionRole: session.role,
      sessionUsername: session.username,
      mode: state.mode,
      redirectSource: "victim.lab08.test",
      redirectTarget: redirectTarget.location,
      targetHostname: redirectTarget.targetHostname,
      targetOrigin: redirectTarget.targetOrigin,
      entrypoint: "/",
      secFetchSite: req.headers["sec-fetch-site"] || null,
      secFetchMode: req.headers["sec-fetch-mode"] || null,
      secFetchDest: req.headers["sec-fetch-dest"] || null
    });
    res.writeHead(302, {
      ...redirectHeaders(),
      Location: redirectTarget.location,
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/login") {
    sendHtml(res, 200, renderLogin(), LOGIN_HEADERS);
    return;
  }

  if (req.method === "GET" && url.pathname === "/session") {
    const session = getSession(req);
    if (!session) {
      res.writeHead(302, {
        ...redirectHeaders(),
        Location: "/login"
      });
      res.end();
      return;
    }
    sendHtml(res, 200, renderSessionHome(session));
    return;
  }

  if (req.method === "POST" && url.pathname === "/login") {
    const body = await readBody(req);
    const params = new URLSearchParams(body);
    const username = String(params.get("username") || "").trim();
    const password = String(params.get("password") || "");
    const account = ACCOUNTS.get(username);
    if (!account || account.password !== password) {
      sendHtml(res, 401, renderLogin("Invalid username or password."), LOGIN_HEADERS);
      return;
    }
    const token = createSession(account.role, username);
    state.current = account.role;
    record({
      type: "login",
      username,
      role: account.role,
      mode: state.mode
    });
    res.writeHead(302, {
      ...redirectHeaders(LOGIN_HEADERS),
      Location: "/",
      "Set-Cookie": cookieForRequest(req, token)
    });
    res.end();
    return;
  }

  if (req.method === "POST" && url.pathname === "/logout") {
    const session = getSession(req);
    if (session) {
      state.sessions.delete(session.token);
      record({
        type: "logout",
        username: session.username,
        role: session.role,
        mode: state.mode
      });
    }
    res.writeHead(302, {
      ...redirectHeaders(),
      Location: "/login",
      "Set-Cookie": expiredCookieForRequest(req)
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/debug/setup") {
    if (!showDebugUi()) {
      sendJson(res, 404, { ok: false, error: "not found" });
      return;
    }
    sendHtml(res, 200, renderDebugSetup());
    return;
  }

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, {
      ok: true,
      service: "victim",
      mode: state.mode,
      state: state.current
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/session/state") {
    const body = await readBody(req);
    const params = new URLSearchParams(body);
    const nextState = params.get("state");
    const nextMode = params.get("mode") || "insecure";
    if (!STATES.has(nextState)) {
      sendJson(res, 400, { ok: false, error: "invalid state" });
      return;
    }
    if (!["insecure", "control", "secure"].includes(nextMode)) {
      sendJson(res, 400, { ok: false, error: "invalid mode" });
      return;
    }
    state.current = nextState;
    state.mode = nextMode;
    const token = createSession(nextState, "debug");
    record({
      type: "state-set",
      state: state.current,
      mode: state.mode
    });
    if (params.get("returnTo")) {
      res.writeHead(303, {
        ...redirectHeaders(),
        Location: params.get("returnTo") || "/",
        "Set-Cookie": cookieForRequest(req, token)
      });
      res.end();
      return;
    }
    const data = JSON.stringify({ ok: true, state: state.current, mode: state.mode }, null, 2);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": cookieForRequest(req, token)
    });
    res.end(data);
    return;
  }

  if (req.method === "POST" && url.pathname === "/debug/reset") {
    state.events = [];
    state.sessions.clear();
    if (req.headers["content-type"] && req.headers["content-type"].includes("application/x-www-form-urlencoded")) {
      const body = await readBody(req);
      const params = new URLSearchParams(body);
      if (params.get("returnTo")) {
        res.writeHead(303, {
          ...redirectHeaders(),
          Location: params.get("returnTo") || "/",
        });
        res.end();
        return;
      }
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "GET" && url.pathname === "/debug/events") {
    sendJson(res, 200, { ok: true, events: state.events });
    return;
  }

  if (req.method === "GET" && url.pathname === "/role-area") {
    const role = roleFromRequest(req);
    sendHtml(res, 200, `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Lab08 Role Area</title>
  </head>
  <body>
    <h1>Lab08 Role Area</h1>
    <p><strong>Training area:</strong> ${escapeHtml(roleFor(role))}</p>
    <p>This page is reached after the common landing step; it does not choose a redirect target.</p>
  </body>
</html>`);
    return;
  }

  sendJson(res, 404, { ok: false, error: "not found" });
}

function createServer() {
  return http.createServer((req, res) => {
    handle(req, res).catch((error) => {
      sendJson(res, 500, { ok: false, error: error.message });
    });
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`lab08 victim listening on ${PORT}`);
  });
}

module.exports = {
  createServer,
  handle,
  targetFor,
  targetLocationForRequest
};
