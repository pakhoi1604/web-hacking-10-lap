const http = require("http");
const fs = require("fs");
const path = require("path");
const { dashboardHtml } = require("./dashboard-template");
const { PORTALS } = require("./portal-data");

const PORT = Number(process.env.PORT || 3000);
const OBSERVER_URL = process.env.OBSERVER_URL || "";
const DASHBOARD_CSS = fs.readFileSync(path.join(__dirname, "public", "dashboard.css"), "utf8");
const TARGET_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-site",
  "X-Content-Type-Options": "nosniff"
};

function sendObserverEvent(event) {
  if (!OBSERVER_URL) return;
  try {
    const observerUrl = new URL(OBSERVER_URL);
    const data = JSON.stringify({
      observedAt: new Date().toISOString(),
      service: "redirect-targets",
      ...event
    });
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
    // Observer delivery must not affect target responses.
  }
}

function handle(req, res) {
  const host = String(req.headers.host || "").split(":")[0];
  const allowed = new Set(Object.keys(PORTALS));

  if (req.method === "GET" && req.url.split("?")[0] === "/assets/dashboard.css") {
    res.writeHead(200, {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(DASHBOARD_CSS);
    return;
  }

  if (!allowed.has(host)) {
    res.writeHead(404, {
      ...TARGET_HEADERS,
      "Content-Type": "text/plain; charset=utf-8",
    });
    res.end("not found\n");
    return;
  }

  sendObserverEvent({
    type: "target-hit",
    targetHostname: host,
    path: req.url,
    secFetchSite: req.headers["sec-fetch-site"] || null,
    secFetchMode: req.headers["sec-fetch-mode"] || null,
    secFetchDest: req.headers["sec-fetch-dest"] || null
  });

  res.writeHead(200, TARGET_HEADERS);
  res.end(dashboardHtml(PORTALS[host]));
}

function createServer() {
  return http.createServer(handle);
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`lab08 redirect targets listening on ${PORT}`);
  });
}

module.exports = {
  createServer,
  handle
};
