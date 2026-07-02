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
    sendJson(res, 200, { ok: true, state: state.current, mode: state.mode });
    return;
  }

  if (req.method === "POST" && url.pathname === "/debug/reset") {
    state.events = [];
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

http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    sendJson(res, 500, { ok: false, error: error.message });
  });
}).listen(PORT, () => {
  console.log(`lab08 victim listening on ${PORT}`);
});
