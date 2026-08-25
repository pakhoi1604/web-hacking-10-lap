import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const compose = readFileSync(join(root, "docker-compose.yml"), "utf8");
const script = readFileSync(join(root, "script.sh"), "utf8");

test("all five services are defined", () => {
  for (const svc of ["dns:", "web:", "attacker:", "bot:", "browser:"]) {
    assert.ok(compose.includes(`  ${svc}`), `missing service ${svc}`);
  }
});

test("internal network is isolated (no Internet)", () => {
  assert.match(compose, /lab06-internal:\s*\n\s*internal:\s*true/);
});

test("internal subnet is 172.29.240.0/24 (avoids lab08 172.28)", () => {
  assert.ok(compose.includes("172.29.240.0/24"));
});

test("services have the expected static IPs", () => {
  assert.ok(compose.includes("172.29.240.53")); // dns
  assert.ok(compose.includes("172.29.240.20")); // web
  assert.ok(compose.includes("172.29.240.10")); // attacker
  assert.ok(compose.includes("172.29.240.21")); // bot
  assert.ok(compose.includes("172.29.240.30")); // browser
});

test("only the GUI browser is exposed to the host, on 127.0.0.1:3001", () => {
  assert.ok(compose.includes("127.0.0.1"));
  assert.ok(compose.includes('published: "3001"'));
});

test("bot receives the FLAG via env and defaults to FLAG{...}", () => {
  assert.match(compose, /FLAG=\$\{FLAG:-FLAG\{[a-z_]+\}\}/);
});

test("attacker and bot point at the CoreDNS resolver", () => {
  const dnsRefs = compose.match(/172\.29\.240\.53/g) || [];
  // one for the dns service IP, plus at least attacker+bot+browser resolver refs
  assert.ok(dnsRefs.length >= 4, `expected >=4 refs to CoreDNS IP, got ${dnsRefs.length}`);
});

test("secure launcher starts the GUI browser and prints access guidance", () => {
  const secureCase = script.match(/  cp4\|secure\)\n([\s\S]*?)\n    ;;/)?.[1];
  assert.ok(secureCase, "missing cp4|secure launcher case");
  assert.match(secureCase, /docker compose "\$\{SECURE\[@\]\}" up -d --build dns web attacker bot browser/);
  assert.ok(secureCase.includes("http://127.0.0.1:3001"));
  assert.ok(secureCase.includes("http://bot.test:1337/"));
});
