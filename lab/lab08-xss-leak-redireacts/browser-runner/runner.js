const runnerMode = process.env.RUNNER_MODE || "fetch-matrix";

if (runnerMode === "baseline") {
  require("./baseline-runner");
} else if (runnerMode === "fetch-matrix") {
  require("./fetch-matrix");
} else if (runnerMode === "fetch-audit") {
  require("./fetch-audit");
} else if (runnerMode === "navigation-audit") {
  require("./navigation-audit");
} else {
  throw new Error(`unknown browser-runner mode: ${runnerMode}`);
}
