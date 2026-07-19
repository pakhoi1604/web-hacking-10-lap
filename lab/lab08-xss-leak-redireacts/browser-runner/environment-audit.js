const dns = require("node:dns").promises;
const fs = require("node:fs/promises");
const https = require("node:https");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

const ATTACKER_ORIGIN = process.env.CP0_ATTACKER_ORIGIN || "https://attacker.test";
const VICTIM_ORIGIN = process.env.CP0_VICTIM_ORIGIN || "https://auth.victim.test";
const CA_PATH = process.env.LAB08_CA_PATH || "/certs/lab08-ca.crt";
const OUT_DIR = path.join(process.cwd(), "results", "environment-audit");
const GATEWAY_ADDRESS = "172.28.0.10";
const BROWSER_LAUNCH_FLAGS = ["--disable-quic"];
const RUNNER_IMAGE = "mcr.microsoft.com/playwright:v1.61.0-noble@sha256:57b65fdc9ceabe0ef613124c7bbe2babcf9362c4d85e382fe3b03604e84b428a";
const EXPECTED_HOSTS = [
  "attacker.test",
  "auth.victim.test",
  "admin.victim.test",
  "app.victim.test",
  "portal.victim.test",
  "ajj.pool.attacker.test",
  "000.pool.attacker.test",
  "s001.pool.attacker.test"
];

function request(rawUrl, ca) {
  return new Promise((resolve, reject) => {
    const url = new URL(rawUrl);
    const req = https.request({
      hostname: url.hostname,
      port: Number(url.port || 443),
      path: `${url.pathname}${url.search}`,
      method: "GET",
      servername: url.hostname,
      ca,
      rejectUnauthorized: true,
      headers: { Host: url.host }
    }, (res) => {
      const socket = res.socket;
      const certificateAuthorized = socket?.authorized === true;
      const authorizationError = socket?.authorizationError || null;
      res.resume();
      res.on("end", () => {
        resolve({
          host: url.hostname,
          status: res.statusCode,
          httpVersion: res.httpVersion,
          altSvc: res.headers["alt-svc"] || null,
          certificateAuthorized,
          authorizationError
        });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

async function writeJson(file, data) {
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

async function waitForHttps(origin, ca) {
  let lastError = null;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      return await request(`${origin}/health`, ca);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error(`service did not become ready: ${origin}: ${lastError?.message || "unknown error"}`);
}

async function collectBrowserNavigation() {
  const browser = await chromium.launch({
    headless: process.env.HEADLESS !== "false",
    args: BROWSER_LAUNCH_FLAGS
  });
  const context = await browser.newContext();
  const cdp = await context.newCDPSession(await context.newPage());
  const responses = new Map();
  await cdp.send("Network.enable");
  function recordResponse(response, source) {
    const host = new URL(response.url).hostname;
    if (EXPECTED_HOSTS.includes(host)) {
      responses.set(host, {
        host,
        source,
        protocol: response.protocol,
        remoteIPAddress: response.remoteIPAddress || null,
        remotePort: response.remotePort || null,
        connectionId: response.connectionId || null
      });
    }
  }
  cdp.on("Network.responseReceived", ({ response }) => recordResponse(response, "responseReceived"));
  cdp.on("Network.requestWillBeSent", ({ redirectResponse }) => {
    if (redirectResponse) recordResponse(redirectResponse, "redirectResponse");
  });
  const session = await context.request.post(`${VICTIM_ORIGIN}/session/state`, {
    form: { state: "user", mode: "insecure" }
  });
  if (session.status() !== 200) {
    throw new Error(`CP0 session preparation failed: ${session.status()}`);
  }
  const page = await context.pages()[0];
  await page.goto(ATTACKER_ORIGIN, { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    const destinations = [
      "https://ajj.pool.attacker.test/health",
      "https://000.pool.attacker.test/health"
    ];
    await Promise.all(destinations.map((destination) => new Promise((resolve) => {
      const frame = document.createElement("iframe");
      frame.src = destination;
      frame.onload = frame.onerror = () => {
        frame.remove();
        resolve();
      };
      document.body.appendChild(frame);
    })));
  });
  await page.evaluate((destination) => {
    const link = document.createElement("a");
    link.href = destination;
    link.textContent = "CP0 cross-site navigation";
    document.body.appendChild(link);
    link.click();
  }, `${VICTIM_ORIGIN}/?rid=cp0-environment-audit`);
  await page.waitForTimeout(500);
  const debugResponse = await context.request.get(`${VICTIM_ORIGIN}/debug/events`);
  const debug = await debugResponse.json();
  const event = Array.isArray(debug.events)
    ? debug.events.filter((item) => item.requestId === "cp0-environment-audit").at(-1) || null
    : null;
  const navigation = {
    browserVersion: browser.version(),
    redirectObserved: Boolean(event),
    secFetchSite: event?.secFetchSite || null,
    secFetchMode: event?.secFetchMode || null,
    secFetchDest: event?.secFetchDest || null,
    observedResponses: EXPECTED_HOSTS
      .filter((host) => ["attacker.test", "auth.victim.test", "ajj.pool.attacker.test", "000.pool.attacker.test"].includes(host))
      .map((host) => responses.get(host) || { host, missing: true })
  };
  await cdp.detach();
  await context.close();
  await browser.close();
  return navigation;
}

async function main() {
  const ca = await fs.readFile(CA_PATH);
  await fs.mkdir(OUT_DIR, { recursive: true });

  const readiness = await Promise.all([
    waitForHttps(ATTACKER_ORIGIN, ca),
    waitForHttps(VICTIM_ORIGIN, ca)
  ]);
  const dnsResults = await Promise.all(EXPECTED_HOSTS.map(async (host) => ({ host, addresses: await dns.resolve4(host) })));
  const protocolResults = await Promise.all(EXPECTED_HOSTS.map((host) => request(`https://${host}/health`, ca)));

  // This navigation is validation-only. It confirms the environment header
  // shape and is never consumed by the CP2 attacker classifier.
  const browserNavigation = await collectBrowserNavigation();

  const result = {
    schemaVersion: "lab08.cp0.environment-audit.v1",
    timestamp: new Date().toISOString(),
    browser: {
      launchFlags: BROWSER_LAUNCH_FLAGS,
      proxyServerConfigured: BROWSER_LAUNCH_FLAGS.some((flag) => flag.startsWith("--proxy-server"))
    },
    runtime: {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      playwrightVersion: require("playwright/package.json").version,
      containerImageDigest: RUNNER_IMAGE
    },
    dns: dnsResults,
    readiness,
    protocol: protocolResults,
    browserNavigation,
    validationOnly: true,
    checks: {
      dnsResolvesToGateway: dnsResults.every(({ addresses }) => addresses.includes(GATEWAY_ADDRESS)),
      trustedCertificates: protocolResults.every((item) => item.certificateAuthorized),
      altSvcAbsent: protocolResults.every((item) => item.altSvc === null),
      chromiumHttp11Only: browserNavigation.observedResponses.every((item) => item.protocol === "http/1.1"),
      chromiumDirectRouting: browserNavigation.observedResponses.every((item) => item.remoteIPAddress === GATEWAY_ADDRESS),
      quicDisabled: BROWSER_LAUNCH_FLAGS.includes("--disable-quic"),
      noProxyServerFlag: !BROWSER_LAUNCH_FLAGS.some((flag) => flag.startsWith("--proxy-server")),
      crossSiteNavigation: browserNavigation.redirectObserved
        && browserNavigation.secFetchSite === "cross-site"
        && browserNavigation.secFetchMode === "navigate"
        && browserNavigation.secFetchDest === "document"
    }
  };
  result.pass = Object.values(result.checks).every(Boolean);

  await writeJson(path.join(OUT_DIR, "environment-audit.json"), result);
  await fs.writeFile(path.join(OUT_DIR, "summary.md"), `# Lab08 CP0 Environment Audit\n\nResult: **${result.pass ? "PASS" : "FAIL"}**\n\n- DNS resolves to gateway: ${result.checks.dnsResolvesToGateway}\n- Trusted certificates: ${result.checks.trustedCertificates}\n- Chromium HTTP/1.1 only: ${result.checks.chromiumHttp11Only}\n- Alt-Svc absent: ${result.checks.altSvcAbsent}\n- Chromium direct routing: ${result.checks.chromiumDirectRouting}\n- QUIC disabled: ${result.checks.quicDisabled}\n- No browser proxy flag: ${result.checks.noProxyServerFlag}\n- Cross-site navigation: ${result.checks.crossSiteNavigation}\n`);

  if (!result.pass) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
