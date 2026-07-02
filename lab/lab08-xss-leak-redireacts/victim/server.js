const http = require("http");
const { randomUUID } = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const OBSERVER_URL = process.env.OBSERVER_URL || "";
const STATES = new Set(["guest", "user", "admin"]);
const state = {
  current: "guest",
  mode: process.env.LAB_MODE || "insecure",
  events: []
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sendHtml(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(data);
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

function renderHome() {
  const target = targetFor(state.mode, state.current);
  const options = ["guest", "user", "admin"].map((name) => {
    const checked = state.current === name ? " checked" : "";
    return `<label><input type="radio" name="state" value="${name}"${checked}> ${name}</label>`;
  }).join("\n            ");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Lab08 CP1 Redirect Topology Setup</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 860px; margin: 32px auto; line-height: 1.5; }
      code, pre { background: #f4f4f4; padding: 2px 4px; border-radius: 4px; }
      .panel { border: 1px solid #ddd; border-radius: 6px; padding: 16px; margin: 16px 0; }
      button, a.button { display: inline-block; margin-top: 8px; padding: 8px 12px; border: 1px solid #333; border-radius: 4px; background: #fff; color: #111; text-decoration: none; cursor: pointer; }
      label { display: block; margin: 6px 0; }
    </style>
  </head>
  <body>
    <h1>Lab08 CP1 Redirect Topology Setup</h1>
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
      <a class="button" href="/redirect">Trigger /redirect</a>
      <p>For CP1 verification, inspect the <code>Location</code> response header and compare it with <code>/debug/events</code> or observer ground truth after the experiment.</p>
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
    sendHtml(res, 200, renderHome());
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
    record({
      type: "state-set",
      state: state.current,
      mode: state.mode
    });
    if (params.get("returnTo")) {
      res.writeHead(303, {
        Location: params.get("returnTo") || "/",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });
      res.end();
      return;
    }
    sendJson(res, 200, { ok: true, state: state.current, mode: state.mode });
    return;
  }

  if (req.method === "POST" && url.pathname === "/debug/reset") {
    state.events = [];
    if (req.headers["content-type"] && req.headers["content-type"].includes("application/x-www-form-urlencoded")) {
      const body = await readBody(req);
      const params = new URLSearchParams(body);
      if (params.get("returnTo")) {
        res.writeHead(303, {
          Location: params.get("returnTo") || "/",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff"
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

  if (req.method === "GET" && url.pathname === "/redirect") {
    const requestId = url.searchParams.get("rid") || randomUUID();
    const redirectTarget = targetFor(state.mode, state.current);
    const location = `http://${redirectTarget}:8080/landing?rid=${encodeURIComponent(requestId)}`;
    record({
      type: "redirect",
      requestId,
      victimState: state.current,
      mode: state.mode,
      redirectSource: "victim.lab08.test",
      redirectTarget: location,
      targetHostname: redirectTarget,
      secFetchSite: req.headers["sec-fetch-site"] || null,
      secFetchMode: req.headers["sec-fetch-mode"] || null,
      secFetchDest: req.headers["sec-fetch-dest"] || null
    });
    res.writeHead(302, {
      Location: location,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end();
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
  targetFor
};
