const http = require("http");

const PORT = Number(process.env.PORT || 3000);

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

  res.writeHead(200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff"
  });
  res.end("Lab08 redirect target reached.\n");
}

http.createServer(handle).listen(PORT, () => {
  console.log(`lab08 redirect targets listening on ${PORT}`);
});
