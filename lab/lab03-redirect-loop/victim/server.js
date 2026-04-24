const express = require("express");
const morgan = require("morgan");
const cookieSession = require("cookie-session");
const { Curl } = require("node-libcurl");
const dns = require("dns").promises;
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const INTERNAL_TARGET_IP = process.env.INTERNAL_TARGET_IP || "169.254.169.254";
const MINIO_ENDPOINT = process.env.MINIO_ENDPOINT || "http://minio:9000";
const MINIO_PUBLIC_BUCKET = process.env.MINIO_PUBLIC_BUCKET || "manga-public";

const WAF_BLOCKED = [
  "169.254.169.254", "169.254.", "imds-mock",
  "localhost", "127.0.0.1", "0.0.0.0",
];

const USERS = {
  "user": "manga2024",
  "guest": "guest",
};

const CHAPTERS = [
  { id: 1, title: "Demon Slayer", chapter: "Ch.001 - Cruelty", file: "ch-001.txt", cover: "🔴" },
  { id: 2, title: "One Piece", chapter: "Ch.001 - Romance Dawn", file: "ch-002.txt", cover: "🟡" },
  { id: 3, title: "Jujutsu Kaisen", chapter: "Ch.001 - Ryomen Sukuna", file: "ch-003.txt", cover: "🟣" },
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
    curl.setOpt("MAXREDIRS", 15);
    curl.setOpt("TIMEOUT", 10);
    curl.setOpt("SSL_VERIFYPEER", false);
    curl.setOpt("HEADER", true);
    if (resolveEntries.length > 0) curl.setOpt("RESOLVE", resolveEntries);
    curl.on("end", (statusCode, data) => { curl.close(); resolve(data.toString()); });
    curl.on("error", (err) => { curl.close(); reject(err); });
    curl.perform();
  });
}

function extractBody(raw) {
  const parts = raw.split("\r\n\r\n");
  return parts[parts.length - 1].trim();
}

app.use(morgan("combined"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieSession({ name: "session", secret: "mangasync-secret-key", maxAge: 24 * 60 * 60 * 1000 }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => res.json({ status: "ok", service: "mangasync-victim" }));

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "login.html"));
});

app.post("/login", (req, res) => {
  const { username, password, return_url } = req.body;
  const redirectTo = return_url || "/dashboard";
  if (USERS[username] && USERS[username] === password) {
    req.session.user = username;
    return res.redirect(`/auth/callback?return_url=${encodeURIComponent(redirectTo)}`);
  }
  res.redirect(`/login?error=1&return_url=${encodeURIComponent(redirectTo)}`);
});

app.get("/logout", (req, res) => {
  req.session = null;
  res.redirect("/");
});

app.get("/dashboard", (req, res) => {
  if (!req.session.user) return res.redirect(`/login?return_url=/dashboard`);
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// Chapter page — render dashboard, chapter content loaded via /api/chapter/:id
app.get("/dashboard/chapter/:id", (req, res) => {
  if (!req.session.user) {
    return res.redirect(`/login?return_url=/dashboard/chapter/${req.params.id}`);
  }
  // Serve dashboard with chapter id in query so JS can auto-load
  res.redirect(`/dashboard?chapter=${req.params.id}`);
});

// API: fetch chapter content — uses /auth/callback internally
app.get("/api/chapter/:id", async (req, res, next) => {
  if (!req.session.user) return res.status(401).json({ error: "Unauthorized" });
  const chapter = CHAPTERS.find(c => c.id === parseInt(req.params.id));
  if (!chapter) return res.status(404).json({ error: "Not found" });

  const cdnUrl = `${MINIO_ENDPOINT}/${MINIO_PUBLIC_BUCKET}/${chapter.file}`;

  if (isBlockedByWAF(cdnUrl)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  try {
    const parsedUrl = new URL(cdnUrl);
    const hostname = parsedUrl.hostname;
    const port = parsedUrl.port || 80;
    const ip = await resolveHostToIP(hostname);
    const resolveEntries = ip ? [`${hostname}:${port}:${ip}`] : [];
    resolveEntries.push(`169.254.169.254:80:${INTERNAL_TARGET_IP}`);

    const raw = await curlFetch(cdnUrl, resolveEntries);
    const body = extractBody(raw);
    return res.json({ status: "ok", content: body, title: `${chapter.title} — ${chapter.chapter}` });
  } catch (err) {
    return next(err);
  }
});



// SSRF ENDPOINT — /auth/callback
app.get("/auth/callback", async (req, res, next) => {
  const { return_url } = req.query;
  if (!return_url) return res.redirect("/dashboard");

  if (return_url.startsWith("/")) {
    return res.redirect(return_url);
  }

  // WAF check
  if (isBlockedByWAF(return_url)) {
    return res.status(403).json({
      error: "Forbidden",
      reason: "WAF: Direct access to internal resources is not allowed",
    });
  }

  console.log(`Fetching: ${return_url}`);

  try {
    const parsedUrl = new URL(return_url);
    const hostname = parsedUrl.hostname;
    const port = parsedUrl.port || 80;
    const ip = await resolveHostToIP(hostname);
    const resolveEntries = ip ? [`${hostname}:${port}:${ip}`] : [];
    resolveEntries.push(`169.254.169.254:80:${INTERNAL_TARGET_IP}`);

    const raw = await curlFetch(return_url, resolveEntries);

    try {
      const body = extractBody(raw);
      const data = JSON.parse(body);
      return res.json({ status: "ok", content: data });
    } catch (parseErr) {
      parseErr.rawResponse = raw;
      throw parseErr;
    }
  } catch (err) {
    return next(err);
  }
});

app.use((err, req, res, next) => {
  res.status(500).json({
    error: err.message,
    debug: err.rawResponse ?? err.stack,
  });
});

app.listen(PORT, () => {
  console.log(`Running on port ${PORT}`);
  console.log(`MinIO: ${MINIO_ENDPOINT}`);
});