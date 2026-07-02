const http = require("http");

const PORT = Number(process.env.PORT || 3000);
const OBSERVER_URL = process.env.OBSERVER_URL || "";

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
    // Observer delivery must not affect uniform target responses.
  }
}

function handle(req, res) {
  const host = String(req.headers.host || "").split(":")[0];
  const allowed = new Set([
    "guest.lab08.test",
    "user.lab08.test",
    "admin.lab08.test",
    "landing.lab08.test"
  ]);

  if (!allowed.has(host)) {
    res.writeHead(404, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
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

  res.writeHead(200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff"
  });
  res.end("Lab08 redirect target reached.\n");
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
