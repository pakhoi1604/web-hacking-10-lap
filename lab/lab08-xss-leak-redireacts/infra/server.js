const http = require("http");

const PORT = 8080;
const ROUTES = new Map([
  ["victim.lab08.test", { host: "victim", port: 3000 }],
  ["attacker.lab08.test", { host: "attacker", port: 3000 }],
  ["guest.lab08.test", { host: "redirect-targets", port: 3000 }],
  ["user.lab08.test", { host: "redirect-targets", port: 3000 }],
  ["admin.lab08.test", { host: "redirect-targets", port: 3000 }],
  ["landing.lab08.test", { host: "redirect-targets", port: 3000 }]
]);

function routeFor(hostHeader) {
  const normalized = String(hostHeader || "").toLowerCase();
  const hostname = normalized.split(":")[0];
  if (normalized === "127.0.0.1:5008" || normalized === "localhost:5008") {
    return { host: "victim", port: 3000 };
  }
  if (normalized === "127.0.0.1:5108" || normalized === "localhost:5108") {
    return { host: "attacker", port: 3000 };
  }
  return ROUTES.get(hostname);
}

function proxy(req, res) {
  const hostHeader = req.headers.host || "";
  const upstream = routeFor(hostHeader);
  if (!upstream) {
    res.writeHead(502, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(`unknown lab08 host: ${hostHeader}\n`);
    return;
  }

  const request = http.request({
    hostname: upstream.host,
    port: upstream.port,
    method: req.method,
    path: req.url,
    headers: {
      ...req.headers,
      host: req.headers.host
    }
  }, (upstreamRes) => {
    res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
    upstreamRes.pipe(res);
  });

  request.on("error", (error) => {
    res.writeHead(502, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(`proxy error: ${error.message}\n`);
  });

  req.pipe(request);
}

http.createServer(proxy).listen(PORT, () => {
  console.log(`lab08 proxy listening on ${PORT}`);
});
