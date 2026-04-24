const express = require("express");
const morgan = require("morgan");
const { Curl } = require("node-libcurl");
const dns = require("dns").promises;

const app = express();
const PORT = process.env.PORT || 3000;
const INTERNAL_TARGET_IP = process.env.INTERNAL_TARGET_IP || "192.168.254.10";

const WAF_BLOCKED = [
  "169.254.169.254", "169.254.", "internal-target",
  "localhost", "127.0.0.1", "0.0.0.0",
];

function isBlockedByWAF(url) {
  return WAF_BLOCKED.some((kw) => url.toLowerCase().includes(kw));
}

async function resolveHostToIP(hostname) {
  try { return (await dns.lookup(hostname)).address; } catch (_) { return null; }
}

function curlFetch(url, resolveEntries = []) {
  return new Promise((resolve, reject) => {
    const curl = new Curl();
    curl.setOpt("URL", url);
    curl.setOpt("FOLLOWLOCATION", true);
    curl.setOpt("MAXREDIRS", 10);
    curl.setOpt("TIMEOUT", 10);
    curl.setOpt("SSL_VERIFYPEER", false);
    curl.setOpt("HEADER", true);
    if (resolveEntries.length > 0) curl.setOpt("RESOLVE", resolveEntries);
    curl.on("end", (statusCode, data) => { curl.close(); resolve(data.toString()); });
    curl.on("error", (err) => { curl.close(); reject(err); });
    curl.perform();
  });
}

app.use(morgan("combined"));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok", service: "victim" }));

app.get("/fetch", async (req, res, next) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: "Missing url parameter" });

  if (isBlockedByWAF(url)) {
    return res.status(403).json({
      error: "Forbidden",
      reason: "Direct access to internal resources is not allowed",
    });
  }

  console.log(`[FETCH] Requesting: ${url}`);

  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname;
    const port = parsedUrl.port || 80;
    const ip = await resolveHostToIP(hostname);
    const resolveEntries = ip ? [`${hostname}:${port}:${ip}`] : [];
    resolveEntries.push(`169.254.169.254:80:${INTERNAL_TARGET_IP}`);

    const raw = await curlFetch(url, resolveEntries);

    // BUG: JSON.parse raw buffer chứa toàn bộ HTTP redirect chain
    // SyntaxError được throw tự nhiên, raw được attach để debug
    try {
      const data = JSON.parse(raw);
      return res.json({ status: "ok", result: data.result });
    } catch (parseErr) {
      parseErr.rawResponse = raw;  
      throw parseErr;
    }rawResponse

  } catch (err) {
    return next(err);
  }
});

// BUG: dump rawResponse ra ngoài để debug — chứa full redirect chain + credentials
app.use((err, req, res, next) => {
  console.error(`[ERROR] ${err.message}`);
  res.status(500).json({
    error: err.message,
    debug: err.rawResponse ?? err.stack,
  });
});

app.listen(PORT, () => {
  console.log(`[VICTIM] Running on port ${PORT}`);
  console.log(`[VICTIM] INTERNAL_TARGET_IP = ${INTERNAL_TARGET_IP}`);
  console.log(`[VICTIM] HTTP client: node-libcurl HEADER=true`);
});