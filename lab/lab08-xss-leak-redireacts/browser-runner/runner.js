const phase = process.env.PHASE || "phase5";

if (phase === "phase1") {
  require("./phase1");
} else if (phase === "phase5") {
  require("./phase5");
} else if (phase === "phase8") {
  require("./phase8");
} else {
  throw new Error(`unknown browser-runner phase: ${phase}`);
}
