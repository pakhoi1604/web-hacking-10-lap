const http = require("http");

const PORT = Number(process.env.PORT || 3000);
const events = [];

function sendJson(res, status, body) {
  const data = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(data);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error("invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function store(event) {
  events.push({
    observedAt: new Date().toISOString(),
    ...event
  });
  if (events.length > 2000) {
    events.shift();
  }
}

async function handle(req, res) {
  const url = new URL(req.url, "http://observer.lab08.internal");

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "observer", events: events.length });
    return;
  }

  if (req.method === "POST" && url.pathname === "/events") {
    const event = await readJson(req);
    store(event);
    sendJson(res, 202, { ok: true, stored: events.length });
    return;
  }

  if (req.method === "GET" && url.pathname === "/events") {
    sendJson(res, 200, { ok: true, events });
    return;
  }

  if (req.method === "POST" && url.pathname === "/reset") {
    events.length = 0;
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { ok: false, error: "not found" });
}

http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    sendJson(res, 500, { ok: false, error: error.message });
  });
}).listen(PORT, () => {
  console.log(`lab08 observer listening on ${PORT}`);
});
