const STATES = ["guest", "user", "admin"];
const PROBES = ["probe-a", "probe-b", "probe-c", "probe-d"];
const INSECURE_MAPPING = { guest: "probe-a", user: "probe-b", admin: "probe-c" };
const SECURE_MAPPING = { guest: "probe-d", user: "probe-d", admin: "probe-d" };
const CLASSIFIER_VERSION = "2026-07-10.1";

function reportCountFor(row) {
  if (row.cspReport && Number.isFinite(Number(row.cspReport.count))) {
    return Number(row.cspReport.count);
  }
  if (Number.isFinite(Number(row.reportCount))) {
    return Number(row.reportCount);
  }
  if (row.signal && Number.isFinite(Number(row.signal.reportCount))) {
    return Number(row.signal.reportCount);
  }
  return 0;
}

function eventStatusFor(row) {
  if (row.cspEvent && row.cspEvent.status) return row.cspEvent.status;
  if (row.cspEventStatus) return row.cspEventStatus;
  const violations = row.signal && Array.isArray(row.signal.violations) ? row.signal.violations : [];
  return violations.length > 0 ? "present" : "missing";
}

function navigationOutcomeFor(row) {
  if (row.navigation && row.navigation.status) return row.navigation.status;
  if (row.navigationOutcome) return row.navigationOutcome;
  if (row.signal && row.signal.navigationOutcome) return row.signal.navigationOutcome;
  return "unknown";
}

function isPopupBlocked(row) {
  if (row.navigation && row.navigation.status === "popup-blocked") return true;
  if (row.navigationOutcome === "popup-blocked") return true;
  if (row.signal && row.signal.navigationOutcome === "popup-blocked") return true;
  if (row.signal && row.signal.popupOpened === false) return true;
  return false;
}

function isPresent(row) {
  if (eventStatusFor(row) === "present") return true;
  if (row.cspReport && row.cspReport.status === "present") return true;
  if (reportCountFor(row) > 0) return true;
  return navigationOutcomeFor(row) === "csp-report-received";
}

function summarizeProbe(rows) {
  const present = rows.filter(isPresent).length;
  const popupBlocked = rows.filter(isPopupBlocked).length;
  const timeout = rows.filter((row) => navigationOutcomeFor(row) === "timeout").length;
  const legacyTimeout = rows.filter((row) => navigationOutcomeFor(row) === "timeout-or-navigated").length;
  return {
    rows: rows.length,
    present,
    missing: rows.length - present,
    popupBlocked,
    timeout,
    legacyTimeoutOrNavigated: legacyTimeout
  };
}

function classifyState(rows, state, expectedProbe) {
  const stateRows = rows.filter((row) => row.state === state);
  const byProbe = {};
  for (const probeId of PROBES) {
    byProbe[probeId] = summarizeProbe(stateRows.filter((row) => row.probeId === probeId));
  }

  const popupBlockedRows = Object.values(byProbe).reduce((sum, item) => sum + item.popupBlocked, 0);
  if (stateRows.length === 0) {
    return {
      state,
      classification: "no-signal",
      reason: "no-rows",
      expectedProbe,
      observedProbe: null,
      byProbe,
      popupBlockedRows,
      mappingCorrect: false,
      stableSingleNoViolationProbe: false,
      noViolationProbe: null
    };
  }
  if (popupBlockedRows > 0) {
    return {
      state,
      classification: "invalid",
      reason: "popup-blocked",
      expectedProbe,
      observedProbe: null,
      byProbe,
      popupBlockedRows,
      mappingCorrect: false,
      stableSingleNoViolationProbe: false,
      noViolationProbe: null
    };
  }

  const populated = Object.values(byProbe).filter((item) => item.rows > 0);
  const allPresent = populated.length > 0 && populated.every((item) => item.present === item.rows);
  const allMissing = populated.length > 0 && populated.every((item) => item.missing === item.rows);
  if (allPresent || allMissing) {
    return {
      state,
      classification: "no-signal",
      reason: allPresent ? "all-probes-present" : "all-probes-missing",
      expectedProbe,
      observedProbe: null,
      byProbe,
      popupBlockedRows,
      mappingCorrect: false,
      stableSingleNoViolationProbe: false,
      noViolationProbe: null
    };
  }

  const missingWinners = Object.entries(byProbe)
    .filter(([, value]) => value.rows > 0 && value.missing === value.rows)
    .map(([probeId]) => probeId);
  if (missingWinners.length !== 1) {
    return {
      state,
      classification: "ambiguous",
      reason: "ambiguous-mixed-signal",
      expectedProbe,
      observedProbe: missingWinners.length > 0 ? missingWinners.join(",") : null,
      byProbe,
      popupBlockedRows,
      mappingCorrect: false,
      stableSingleNoViolationProbe: false,
      noViolationProbe: null
    };
  }

  const observedProbe = missingWinners[0];
  const mappingCorrect = observedProbe === expectedProbe;
  return {
    state,
    classification: mappingCorrect ? "single-probe-signal" : "wrong-probe-signal",
    reason: mappingCorrect ? "expected-probe-differs" : "wrong-probe-signal",
    expectedProbe,
    observedProbe,
    byProbe,
    popupBlockedRows,
    mappingCorrect,
    stableSingleNoViolationProbe: true,
    noViolationProbe: observedProbe
  };
}

function distributionsEquivalent(diagnostics) {
  if (diagnostics.length === 0) return false;
  const base = JSON.stringify(diagnostics[0].byProbe);
  return diagnostics.every((item) => JSON.stringify(item.byProbe) === base);
}

function classifyMatrix(rows, mode = "insecure") {
  const expected = mode === "secure" ? SECURE_MAPPING : INSECURE_MAPPING;
  const diagnostics = STATES.map((state) => ({
    ...classifyState(rows, state, expected[state]),
    mode
  }));

  const anyPopupBlocked = diagnostics.some((item) => item.popupBlockedRows > 0);
  const observed = diagnostics.map((item) => item.observedProbe).filter(Boolean);
  const roleSpecificLeak =
    diagnostics[0]?.observedProbe === "probe-a" &&
    diagnostics[1]?.observedProbe === "probe-b" &&
    diagnostics[2]?.observedProbe === "probe-c";

  if (mode === "secure") {
    const landingBaseline = diagnostics.every(
      (item) => item.classification === "single-probe-signal" && item.observedProbe === "probe-d"
    );
    const equivalentNoSignal =
      diagnostics.every((item) => item.classification === "no-signal") &&
      distributionsEquivalent(diagnostics);
    const pass = !anyPopupBlocked && !roleSpecificLeak && (landingBaseline || equivalentNoSignal);
    return {
      classifierVersion: CLASSIFIER_VERSION,
      mode,
      pass,
      reason: pass
        ? (landingBaseline ? "secure-landing-baseline" : "secure-equivalent-no-signal")
        : (roleSpecificLeak ? "secure-role-specific-leak" : "secure-distribution-not-equivalent"),
      anyPopupBlocked,
      diagnostics
    };
  }

  const pass = !anyPopupBlocked && diagnostics.every((item) => item.mappingCorrect);
  return {
    classifierVersion: CLASSIFIER_VERSION,
    mode,
    pass,
    reason: pass ? "insecure-expected-role-probe-mapping" : "insecure-no-valid-single-probe-mapping",
    anyPopupBlocked,
    diagnostics,
    observedProbes: observed
  };
}

module.exports = {
  CLASSIFIER_VERSION,
  STATES,
  PROBES,
  INSECURE_MAPPING,
  SECURE_MAPPING,
  classifyMatrix,
  classifyState,
  isPresent
};
