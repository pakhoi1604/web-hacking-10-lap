const fs = require("node:fs/promises");
const https = require("node:https");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const ATTACKER_ORIGIN = process.env.POOL_ATTACKER_ORIGIN || "https://attacker.test";
const VALIDATION_ORIGIN = process.env.POOL_VALIDATION_ORIGIN || "https://ajj.pool.attacker.test";
const CA_PATH = process.env.LAB08_CA_PATH || "/certs/lab08-ca.crt";
const MIN_BLOCKERS = Number(process.env.POOL_MIN_BLOCKERS || 16);
const MAX_BLOCKERS = Number(process.env.POOL_MAX_BLOCKERS || 320);
const STEP = Number(process.env.POOL_STEP || 16);
const MAX_BLOCKERS_CAP = 4096;
const SAMPLE_COUNT = Number(process.env.POOL_CALIBRATION_SAMPLES || 3);
const STALL_WINDOW_MS = Number(process.env.POOL_STALL_WINDOW_MS || 350);
const WARMUP_MS = Number(process.env.POOL_WARMUP_MS || 300);
const OUT_DIR = path.join(process.cwd(), "results", "pool-calibration");
const RUNNER_IMAGE = "mcr.microsoft.com/playwright:v1.61.0-noble@sha256:57b65fdc9ceabe0ef613124c7bbe2babcf9362c4d85e382fe3b03604e84b428a";

function calibrationCounts(rawCounts, minBlockers, maxBlockers, step) {
  if (rawCounts) {
    const counts = rawCounts.split(",").map((value) => Number(value.trim()));
    if (!counts.length || counts.some((count) => !Number.isInteger(count) || count < 1 || count > MAX_BLOCKERS_CAP)
      || counts.some((count, index) => index > 0 && count <= counts[index - 1])) {
      throw new Error(`POOL_COUNTS must be a strictly increasing list between 1 and ${MAX_BLOCKERS_CAP}`);
    }
    return counts;
  }
  if (!Number.isInteger(minBlockers) || !Number.isInteger(maxBlockers) || !Number.isInteger(step)
    || minBlockers < 1 || maxBlockers < minBlockers || maxBlockers > MAX_BLOCKERS_CAP || step < 1) {
    throw new Error(`pool calibration bounds must be integers within 1..${MAX_BLOCKERS_CAP}`);
  }
  const counts = [];
  for (let count = minBlockers; count <= maxBlockers; count += step) counts.push(count);
  return counts;
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarizeCounts(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.blockerCount)) groups.set(row.blockerCount, []);
    groups.get(row.blockerCount).push(row);
  }
  return [...groups.entries()].sort(([left], [right]) => left - right).map(([blockerCount, samples]) => ({
    blockerCount,
    samples: samples.length,
    stalledSamples: samples.filter((sample) => sample.stalledBeforeRelease).length,
    stallRate: samples.filter((sample) => sample.stalledBeforeRelease).length / samples.length,
    medianElapsedMs: median(samples.map((sample) => sample.separatorElapsedMs)),
    allocationCompleteSamples: samples.filter((sample) => sample.allocationComplete).length,
    cleanupCompleteSamples: samples.filter((sample) => sample.cleanupComplete).length,
    saturatedSamples: samples.filter((sample) => sample.poolSaturated).length
  }));
}

function deriveCapacity(rows, expectedSamples, stallWindowMs) {
  const summaries = summarizeCounts(rows);
  const stableIndex = summaries.findIndex((summary) => summary.samples >= expectedSamples
    && summary.stallRate === 1
    && summary.cleanupCompleteSamples === summary.samples
    && summary.saturatedSamples === summary.samples
    && summary.medianElapsedMs >= stallWindowMs);
  const stable = summaries[stableIndex];
  if (!stable) {
    const incompleteBaseline = summaries.some((summary) => summary.stallRate === 0
      && summary.allocationCompleteSamples !== summary.samples);
    if (incompleteBaseline) {
      return { pass: false, reason: "baseline-allocation-incomplete", summaries, lowerBound: null, upperBound: null };
    }
    return { pass: false, reason: "capacity-calibration-failed", summaries, lowerBound: null, upperBound: null };
  }
  const prior = summaries[stableIndex - 1];
  if (!prior
    || prior.stallRate !== 0
    || prior.allocationCompleteSamples !== prior.samples
    || prior.cleanupCompleteSamples !== prior.samples) {
    return { pass: false, reason: "capacity-transition-not-clean", summaries, lowerBound: null, upperBound: null };
  }
  if (rows.some((row) => !row.cleanupComplete)) {
    return { pass: false, reason: "hold-cleanup-failed", summaries, lowerBound: null, upperBound: null };
  }
  return {
    pass: true,
    reason: "stable-capacity-transition",
    summaries,
    lowerBound: prior.blockerCount,
    upperBound: stable.blockerCount
  };
}

function requestJson(rawUrl, ca) {
  return new Promise((resolve, reject) => {
    const url = new URL(rawUrl);
    const request = https.request({
      hostname: url.hostname,
      port: url.port || 443,
      path: `${url.pathname}${url.search}`,
      servername: url.hostname,
      ca,
      rejectUnauthorized: true,
      headers: { Host: url.host }
    }, (response) => {
      let body = "";
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => {
        try {
          resolve({ status: response.statusCode, body: JSON.parse(body) });
        } catch (error) {
          reject(new Error(`invalid validation JSON: ${error.message}`));
        }
      });
    });
    request.on("error", reject);
    request.end();
  });
}

async function writeJson(file, body) {
  await fs.writeFile(file, `${JSON.stringify(body, null, 2)}\n`);
}

async function ensureDirs() {
  await Promise.all([
    fs.mkdir(path.join(OUT_DIR, "raw", "attacker-observed"), { recursive: true }),
    fs.mkdir(path.join(OUT_DIR, "validation"), { recursive: true }),
    fs.mkdir(path.join(OUT_DIR, "debug-trace"), { recursive: true })
  ]);
}

async function runAttempt(page, runId, blockerCount, sampleIndex, checkpoints, controlledSlot = false) {
  const trialId = `${runId}-${controlledSlot ? "verification" : "calibration"}-${blockerCount}-${sampleIndex}`;
  const row = await page.evaluate((options) => window.runPoolCapacityTrial(options), {
    trialId,
    blockerCount,
    controlledSlot,
    warmupMs: WARMUP_MS,
    stallWindowMs: STALL_WINDOW_MS
  });
  const validation = checkpoints.get(trialId) || [];
  const allocation = validation.find((entry) => entry.stage === "allocation-ready");
  const preRelease = validation.find((entry) => entry.stage === "pre-release");
  const postCleanup = validation.find((entry) => entry.stage === "post-cleanup");
  const activeHoldsBeforeRelease = preRelease?.snapshot.trial?.activeHolds ?? null;
  const rejectedBeforeRelease = preRelease?.snapshot.trial?.rejected ?? null;
  const expiredBeforeRelease = preRelease?.snapshot.trial?.expired ?? null;
  const controlledSlotAccepted = controlledSlot && Boolean(preRelease?.snapshot.holds?.some((hold) => hold.host === "controlled.pool.attacker.test"));
  return {
    ...row,
    allocationComplete: Boolean(allocation && preRelease
      && allocation.snapshot.trial?.activeHolds === row.attemptedHolds
      && preRelease.snapshot.trial?.activeHolds === row.attemptedHolds
      && preRelease.snapshot.trial?.rejected === 0),
    cleanupComplete: Boolean(postCleanup && postCleanup.snapshot.trial?.activeHolds === 0),
    poolSaturated: Boolean(preRelease
      && activeHoldsBeforeRelease < row.attemptedHolds
      && rejectedBeforeRelease === 0
      && expiredBeforeRelease === 0),
    controlledSlotAccepted,
    validation
  };
}

async function runSamples(page, runId, counts, checkpoints) {
  const rows = [];
  for (const blockerCount of counts) {
    for (let sampleIndex = 0; sampleIndex < SAMPLE_COUNT; sampleIndex += 1) {
      rows.push(await runAttempt(page, runId, blockerCount, sampleIndex, checkpoints));
    }
  }
  return rows;
}

async function main() {
  const { chromium } = require("playwright");
  await ensureDirs();
  const ca = await fs.readFile(CA_PATH);
  const runId = randomUUID();
  const counts = calibrationCounts(process.env.POOL_COUNTS, MIN_BLOCKERS, MAX_BLOCKERS, STEP);
  const checkpoints = new Map();
  const browser = await chromium.launch({ headless: process.env.HEADLESS !== "false", args: ["--disable-quic"] });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.exposeBinding("poolCalibrationCheckpoint", async (_source, payload) => {
    const trialId = String(payload.trialId);
    const checkpointUrl = `${VALIDATION_ORIGIN}/validation/snapshot?trial=${encodeURIComponent(trialId)}`;
    let snapshot = await requestJson(checkpointUrl, ca);
    if (payload.stage === "post-cleanup") {
      const deadline = Date.now() + 5000;
      while (snapshot.body.trial?.activeHolds !== 0 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        snapshot = await requestJson(checkpointUrl, ca);
      }
    }
    if (!checkpoints.has(trialId)) checkpoints.set(trialId, []);
    checkpoints.get(trialId).push({
      stage: String(payload.stage),
      attemptedHolds: Number(payload.attemptedHolds),
      snapshot: snapshot.body
    });
    return null;
  });
  await page.goto(`${ATTACKER_ORIGIN}/pool-calibration`, { waitUntil: "domcontentloaded" });

  const preflight = await requestJson(`${VALIDATION_ORIGIN}/validation/snapshot`, ca);
  if (preflight.body.activeHolds !== 0 || preflight.body.limits.maxActiveHolds < Math.max(...counts)) {
    await context.close();
    await browser.close();
    throw new Error("pool calibration preflight failed: active holds remain or MAX_ACTIVE_HOLDS is below the requested count");
  }

  const coarseRows = await runSamples(page, runId, counts, checkpoints);
  const transition = deriveCapacity(coarseRows, SAMPLE_COUNT, STALL_WINDOW_MS);
  const verification = transition.pass ? {
    pass: false,
    reason: "controlled-slot-boundary-unresolved",
    lowerBound: transition.lowerBound,
    upperBound: transition.upperBound,
    rows: []
  } : null;
  const decision = transition.pass
    ? { ...transition, pass: false, reason: verification.reason }
    : transition;

  const snapshot = await requestJson(`${VALIDATION_ORIGIN}/validation/snapshot`, ca);
  const browserVersion = browser.version();
  await context.close();
  await browser.close();

  const attackerRows = coarseRows.map(({
    validation, allocationComplete, cleanupComplete, poolSaturated, controlledSlotAccepted, ...row
  }) => ({
    schemaVersion: "lab08.cp2a.attacker-observed.v1",
    runId,
    ...row,
    rawNote: "attacker-owned hold allocation and separator iframe timing; no victim or ground-truth data"
  }));
  const metadata = {
    runId,
    timestamp: new Date().toISOString(),
    browserVersion,
    playwrightVersion: require("playwright/package.json").version,
    containerImageDigest: RUNNER_IMAGE,
    headless: process.env.HEADLESS !== "false",
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpuCount: os.cpus().length,
    totalMemoryBytes: os.totalmem(),
    counts,
    sampleCount: SAMPLE_COUNT,
    stallWindowMs: STALL_WINDOW_MS
  };
  const result = {
    schemaVersion: "lab08.cp2a.pool-calibration.v1",
    runId,
    pass: decision.pass && Boolean(verification?.pass) && snapshot.body.activeHolds === 0,
    transition,
    decision,
    verification,
    validationOnly: {
      poolSnapshotStatus: snapshot.status,
      activeHoldsAfterCleanup: snapshot.body.activeHolds,
      counters: snapshot.body.counters
    },
    metadata
  };

  await writeJson(path.join(OUT_DIR, "raw", "attacker-observed", "pool-calibration-attacker-observed.json"), attackerRows);
  await writeJson(path.join(OUT_DIR, "validation", "pool-calibration-pool-snapshot.json"), {
    preflight: preflight.body,
    final: result.validationOnly,
    trials: coarseRows.map((row) => ({
      trialId: row.trialId,
      attemptedHolds: row.attemptedHolds,
      allocationComplete: row.allocationComplete,
      cleanupComplete: row.cleanupComplete,
      poolSaturated: row.poolSaturated,
      controlledSlotAccepted: row.controlledSlotAccepted,
      checkpoints: row.validation
    })),
    verificationTrials: verification?.rows.map((row) => ({
      trialId: row.trialId,
      attemptedHolds: row.attemptedHolds,
      allocationComplete: row.allocationComplete,
      cleanupComplete: row.cleanupComplete,
      poolSaturated: row.poolSaturated,
      controlledSlotAccepted: row.controlledSlotAccepted,
      checkpoints: row.validation
    })) || []
  });
  await writeJson(path.join(OUT_DIR, "debug-trace", "pool-calibration-decision.json"), decision);
  await writeJson(path.join(OUT_DIR, "browser-metadata.json"), metadata);
  await writeJson(path.join(OUT_DIR, "result.json"), result);
  await fs.writeFile(path.join(OUT_DIR, "summary.md"), `# Lab08 CP2a Capacity Calibration\n\nResult: **${result.pass ? "PASS" : "FAIL"}**\n\n- Decision: ${result.decision.reason}\n- Saturation bracket: ${transition.lowerBound ?? "not established"}--${transition.upperBound ?? "not established"}\n- Controlled-slot verification: ${verification?.reason ?? "not attempted"}\n- Active holds after cleanup: ${snapshot.body.activeHolds}\n`);
  if (!result.pass) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { main, median, summarizeCounts, deriveCapacity, calibrationCounts };
