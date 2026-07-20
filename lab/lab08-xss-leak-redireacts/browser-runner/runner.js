const runnerMode = process.env.RUNNER_MODE || "fetch-matrix";

if (runnerMode === "baseline") {
  require("./baseline-runner");
} else if (runnerMode === "fetch-matrix") {
  require("./fetch-matrix");
} else if (runnerMode === "fetch-audit") {
  require("./fetch-audit");
} else if (runnerMode === "navigation-audit") {
  require("./navigation-audit");
} else if (runnerMode === "environment-audit") {
  require("./environment-audit");
} else if (runnerMode === "pool-calibration") {
  require("./pool-calibration").main();
} else if (runnerMode === "pool-threshold-search") {
  require("./pool-threshold-search").main();
} else if (runnerMode === "pool-threshold-aggregate") {
  require("./pool-threshold-search").aggregate();
} else if (runnerMode === "pool-ordering-feasibility") {
  require("./pool-ordering-feasibility").main();
} else {
  throw new Error(`unknown browser-runner mode: ${runnerMode}`);
}
