const http = require("http");

const PORT = Number(process.env.PORT || 3000);
const MAX_ACTIVE_HOLDS = Number(process.env.MAX_ACTIVE_HOLDS || 384);
const MAX_HOLD_MS = Number(process.env.MAX_HOLD_MS || 30000);
const activeHolds = new Map();
const counters = { accepted: 0, rejected: 0, completed: 0 };
const trialCounters = new Map();
const trialPruneTimers = new Map();
const trialEvents = new Map();
const TRIAL_RETENTION_MS = 60_000;

function trialId(url) {
  return url.searchParams.get("trial") || "missing";
}

function emptyCounter() {
  return {
    accepted: 0,
    rejected: 0,
    completed: 0,
    expired: 0,
    activeHolds: 0,
    activePeak: 0
  };
}

function counterFor(trial) {
  if (!trialCounters.has(trial)) trialCounters.set(trial, emptyCounter());
  const pruneTimer = trialPruneTimers.get(trial);
  if (pruneTimer) {
    clearTimeout(pruneTimer);
    trialPruneTimers.delete(trial);
  }
  return trialCounters.get(trial);
}

function snapshotCounter(trial) {
  return trialCounters.get(trial) || emptyCounter();
}

function scheduleTrialPrune(trial, trialCounter) {
  if (trialCounter.activeHolds !== 0 || trialPruneTimers.has(trial)) return;
  const timer = setTimeout(() => {
    trialPruneTimers.delete(trial);
    if (trialCounters.get(trial)?.activeHolds === 0) {
      trialCounters.delete(trial);
      trialEvents.delete(trial);
    }
  }, TRIAL_RETENTION_MS);
  timer.unref();
  trialPruneTimers.set(trial, timer);
}

function recordEvent(req, url, kind) {
  const trial = trialId(url);
  const event = { kind, host: req.headers.host || null, nonce: url.searchParams.get("nonce") || null, at: Date.now() };
  if (!trialEvents.has(trial)) trialEvents.set(trial, []);
  const events = trialEvents.get(trial);
  events.push(event);
  if (events.length > 200) events.splice(0, events.length - 200);
  return event;
}

function headers(extra = {}) {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "X-Accel-Buffering": "no",
    "X-Content-Type-Options": "nosniff",
    ...extra
  };
}

function holdId(req, url) {
  return `${req.headers.host || "unknown"}:${url.searchParams.get("trial") || "missing"}:${url.searchParams.get("nonce") || "missing"}`;
}

function sendJson(res, status, body) {
  res.writeHead(status, headers({ "Content-Type": "application/json; charset=utf-8" }));
  res.end(JSON.stringify(body));
}

function serveHold(req, res, url) {
  const trial = trialId(url);
  const id = holdId(req, url);
  if (activeHolds.has(id)) {
    const trialCounter = counterFor(trial);
    counters.rejected += 1;
    trialCounter.rejected += 1;
    sendJson(res, 409, { ok: false, error: "duplicate hold id" });
    return;
  }
  if (activeHolds.size >= MAX_ACTIVE_HOLDS) {
    counters.rejected += 1;
    const trialCounter = trialCounters.get(trial);
    if (trialCounter) {
      trialCounter.rejected += 1;
      scheduleTrialPrune(trial, trialCounter);
    }
    sendJson(res, 429, { ok: false, error: "hold capacity reached" });
    return;
  }

  const trialCounter = counterFor(trial);
  const startedAt = Date.now();
  let settled = false;
  const finish = (reason) => {
    if (settled) return;
    settled = true;
    clearInterval(heartbeat);
    clearTimeout(expiry);
    activeHolds.delete(id);
    counters.completed += 1;
    trialCounter.completed += 1;
    trialCounter.activeHolds -= 1;
    if (reason === "timeout") trialCounter.expired += 1;
    if (!res.writableEnded) {
      res.writeHead(200, headers({ "Content-Type": "text/plain; charset=utf-8" }));
      res.end(`hold-end:${reason}\n`);
    }
    scheduleTrialPrune(trial, trialCounter);
  };

  // Do not send response headers before release. A fetch whose response has
  // started can settle and stop consuming a browser connection slot.
  const heartbeat = null;
  const expiry = setTimeout(() => finish("timeout"), MAX_HOLD_MS);
  activeHolds.set(id, { id, startedAt, host: req.headers.host || null, trial, nonce: url.searchParams.get("nonce") || null });
  counters.accepted += 1;
  trialCounter.accepted += 1;
  trialCounter.activeHolds += 1;
  trialCounter.activePeak = Math.max(trialCounter.activePeak, trialCounter.activeHolds);
  res.on("close", () => finish("client-closed"));
}

function handle(req, res) {
  const url = new URL(req.url, "http://pool.attacker.test");
  if (req.method !== "GET") {
    sendJson(res, 405, { ok: false, error: "method not allowed" });
    return;
  }
  if (url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "pool-server", activeHolds: activeHolds.size });
    return;
  }
  if (url.pathname === "/validation/snapshot") {
    const trial = url.searchParams.get("trial");
    sendJson(res, 200, {
      ok: true,
      activeHolds: activeHolds.size,
      counters,
      limits: { maxActiveHolds: MAX_ACTIVE_HOLDS, maxHoldMs: MAX_HOLD_MS },
      trial: trial ? { id: trial, ...snapshotCounter(trial) } : null,
      holds: [...activeHolds.values()],
      events: trial ? (trialEvents.get(trial) || []) : []
    });
    return;
  }
  if (url.pathname === "/hold") {
    serveHold(req, res, url);
    return;
  }
  if (url.pathname === "/separator") {
    recordEvent(req, url, "separator");
    res.writeHead(200, headers({ "Content-Type": "text/plain; charset=utf-8" }));
    res.end(`separator:${url.searchParams.get("nonce") || "missing"}\n`);
    return;
  }
  if (url.pathname === "/clock") {
    recordEvent(req, url, "clock");
    const delay = Math.max(0, Math.min(5000, Number(url.searchParams.get("delay") || 0)));
    setTimeout(() => {
      res.writeHead(200, headers({ "Content-Type": "text/plain; charset=utf-8" }));
      res.end(`clock:${delay}\n`);
    }, delay);
    return;
  }
  if (url.pathname === "/ordering-redirect") {
    const target = url.searchParams.get("target") || "";
    if (!/^https:\/\/(aaa|zzz)\.pool\.attacker\.test\/clock\?/.test(target)) {
      sendJson(res, 400, { ok: false, error: "invalid ordering redirect target" });
      return;
    }
    recordEvent(req, url, "ordering-redirect");
    res.writeHead(302, headers({ Location: target }));
    res.end();
    return;
  }
  sendJson(res, 404, { ok: false, error: "not found" });
}

function createServer() {
  return http.createServer(handle);
}

if (require.main === module) {
  createServer().listen(PORT, () => console.log(`lab08 pool-server listening on ${PORT}`));
}

module.exports = { createServer, handle, headers };
