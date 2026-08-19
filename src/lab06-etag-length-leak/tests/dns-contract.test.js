import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const corefile = readFileSync(join(root, "infra/dns/Corefile"), "utf8");

test("attacker.test resolves to the attacker IP", () => {
  assert.match(corefile, /attacker\.test:53/);
  assert.ok(corefile.includes("172.29.240.10"));
});

test("victim.test (bare + any subdomain) resolves to the victim IP", () => {
  assert.match(corefile, /victim\.test:53/);
  // optional-subdomain match so bare victim.test AND web.victim.test both resolve
  assert.match(corefile, /\)\?victim\\\.test/);
  assert.ok(corefile.includes("172.29.240.20"));
});

test("bot.test resolves to the bot IP", () => {
  assert.match(corefile, /bot\.test:53/);
  assert.ok(corefile.includes("172.29.240.21"));
});

test("attacker and victim are cross-site (different registrable domains)", () => {
  // The whole lab hinges on this: attacker.test !== victim.test as a SITE,
  // so SameSite cookie semantics are exercised for real.
  assert.ok(corefile.includes("attacker.test:53"));
  assert.ok(corefile.includes("victim.test:53"));
  assert.notEqual("attacker.test", "victim.test");
});

test("unknown names are REFUSED (no Internet fallthrough)", () => {
  assert.match(corefile, /\.:53\s*\{[\s\S]*rcode REFUSED/);
});
