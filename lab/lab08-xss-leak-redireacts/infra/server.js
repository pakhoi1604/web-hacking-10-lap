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

function proxy(req, res) {
  const hostname = String(req.headers.host || "").split(":")[0];
  const upstream = ROUTES.get(hostname);
  if (!upstream) {
    res.writeHead(502, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(`unknown lab08 host: ${hostname}\n`);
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
