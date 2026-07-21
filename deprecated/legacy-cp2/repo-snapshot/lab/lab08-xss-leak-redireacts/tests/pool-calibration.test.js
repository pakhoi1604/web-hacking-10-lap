const assert = require("node:assert/strict");
const test = require("node:test");
const { calibrationCounts, deriveCapacity } = require("../browser-runner/pool-calibration");
const { aggregate, midpoint, classifyRows, fixedBoundary, snapshotEvidence } = require("../browser-runner/pool-threshold-search");

function row(blockerCount, stalledBeforeRelease, separatorElapsedMs = stalledBeforeRelease ? 350 : 20, overrides = {}) {
  return {
    blockerCount,
    stalledBeforeRelease,
    separatorElapsedMs,
    allocationComplete: true,
    cleanupComplete: true,
    poolSaturated: stalledBeforeRelease,
    ...overrides
  };
}

test("capacity calibration accepts one clean stable transition", () => {
  const result = deriveCapacity([
    row(15, false), row(15, false), row(15, false),
    row(16, true), row(16, true), row(16, true)
  ], 3, 350);
  assert.equal(result.pass, true);
  assert.equal(result.lowerBound, 15);
  assert.equal(result.upperBound, 16);
});

test("capacity calibration rejects an unstable or missing transition", () => {
  const unstable = deriveCapacity([
    row(15, true), row(15, false), row(15, false),
    row(16, true), row(16, true), row(16, true)
  ], 3, 350);
  const missing = deriveCapacity([row(16, false), row(16, false), row(16, false)], 3, 350);
  assert.equal(unstable.pass, false);
  assert.equal(unstable.reason, "capacity-transition-not-clean");
  assert.equal(missing.reason, "capacity-calibration-failed");
});

test("capacity calibration accepts a saturated upper bound after a complete baseline", () => {
  const result = deriveCapacity([
    row(128, false), row(128, false), row(128, false),
    row(256, true, 350, { allocationComplete: false, poolSaturated: true }),
    row(256, true, 350, { allocationComplete: false, poolSaturated: true }),
    row(256, true, 350, { allocationComplete: false, poolSaturated: true })
  ], 3, 350);
  assert.equal(result.pass, true);
  assert.equal(result.upperBound, 256);
  assert.equal(result.lowerBound, 128);
});

test("capacity calibration rejects incomplete non-stalling baselines", () => {
  const result = deriveCapacity([
    row(128, false), row(128, false), row(128, false),
    row(256, false, 20, { allocationComplete: false })
  ], 3, 350);
  assert.equal(result.pass, false);
  assert.equal(result.reason, "baseline-allocation-incomplete");
});

test("registered count schedules are bounded at 4096", () => {
  assert.deepEqual(calibrationCounts("128,256,512,1024,2048,4096", 16, 320, 16), [128, 256, 512, 1024, 2048, 4096]);
  assert.throws(() => calibrationCounts("128,4097", 16, 320, 16), /4096/);
  assert.throws(() => calibrationCounts("128,128", 16, 320, 16), /strictly increasing/);
});

test("threshold search resolves only unanimous adjacent outcomes", () => {
  const admitted = [{ acquisitionComplete: true, pendingAtStallWindow: false, cleanupComplete: true, proxyHeadroom: true, runnerNofileHeadroom: true, rejected: 0, expired: 0 }];
  const saturated = [{ acquisitionComplete: true, pendingAtStallWindow: true, cleanupComplete: true, proxyHeadroom: true, runnerNofileHeadroom: true, rejected: 0, expired: 0 }];
  const mixed = [...admitted, ...saturated];
  assert.equal(midpoint(256, 512), 384);
  assert.equal(classifyRows(admitted), "admitted");
  assert.equal(classifyRows(saturated), "saturated");
  assert.equal(classifyRows(mixed), "mixed");
  assert.equal(fixedBoundary(new Map([[383, admitted], [384, saturated]]), 383, 384), true);
  assert.equal(fixedBoundary(new Map([[383, mixed], [384, saturated]]), 383, 384), false);
});

test("threshold search exports an aggregate gate for three sessions", () => {
  assert.equal(typeof aggregate, "function");
});

test("threshold search keeps only lifecycle summaries in validation artifacts", () => {
  const summary = snapshotEvidence({
    ok: true,
    activeHolds: 2,
    counters: { accepted: 2 },
    limits: { maxActiveHolds: 4096 },
    trial: { id: "trial-1", activeHolds: 2, activePeak: 2, accepted: 2, rejected: 0, completed: 0, expired: 0 },
    holds: [{ id: "hold-a" }, { id: "hold-b" }]
  });
  assert.equal(summary.holds, undefined);
  assert.deepEqual(summary.trial, { id: "trial-1", accepted: 2, rejected: 0, completed: 0, expired: 0, activeHolds: 2, activePeak: 2 });
});
