const assert = require("node:assert/strict");
const test = require("node:test");
const { calibrationCounts, deriveCapacity } = require("../browser-runner/pool-calibration");

function row(blockerCount, stalledBeforeRelease, separatorElapsedMs = stalledBeforeRelease ? 350 : 20, overrides = {}) {
  return {
    blockerCount,
    stalledBeforeRelease,
    separatorElapsedMs,
    allocationComplete: true,
    cleanupComplete: true,
    ...overrides
  };
}

test("capacity calibration accepts one clean stable transition", () => {
  const result = deriveCapacity([
    row(15, false), row(15, false), row(15, false),
    row(16, true), row(16, true), row(16, true)
  ], 3, 350);
  assert.equal(result.pass, true);
  assert.equal(result.capacity, 16);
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

test("capacity calibration rejects incomplete allocation before claiming a limit", () => {
  const result = deriveCapacity([
    row(128, false), row(128, false), row(128, false),
    row(256, false, 20, { allocationComplete: false })
  ], 3, 350);
  assert.equal(result.pass, false);
  assert.equal(result.reason, "allocation-incomplete");
});

test("registered count schedules are bounded at 4096", () => {
  assert.deepEqual(calibrationCounts("128,256,512,1024,2048,4096", 16, 320, 16), [128, 256, 512, 1024, 2048, 4096]);
  assert.throws(() => calibrationCounts("128,4097", 16, 320, 16), /4096/);
  assert.throws(() => calibrationCounts("128,128", 16, 320, 16), /strictly increasing/);
});
