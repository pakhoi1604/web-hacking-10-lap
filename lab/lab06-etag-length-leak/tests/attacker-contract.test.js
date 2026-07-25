import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const server = readFileSync(join(root, "attacker/index.js"), "utf8");
const skeleton = readFileSync(join(root, "attacker/public/index.html"), "utf8");
const exploit = readFileSync(join(root, "attacker/public/index.solution.html"), "utf8");
const botConf = readFileSync(join(root, "attacker/bot/conf.js"), "utf8");

test("exploit targets the cross-site victim origin", () => {
  assert.match(exploit, /const BASE_URL = "http:\/\/web\.victim\.test:3000"/);
});

test("exploit starts from the FLAG{ prefix and [a-z_] charset", () => {
  assert.match(exploit, /\?\?\s*"FLAG\{"/);
  assert.ok(exploit.includes('CHARS = [..."_abcdefghijklmnopqrstuvwxyz"]'));
});

test("exploit uses the history.length oracle (diff 2 vs 3)", () => {
  assert.ok(exploit.includes("win.history.length"));
  assert.ok(exploit.includes("return diff === 2"));
});

test("exploit does the two-navigation revalidation trick", () => {
  const navs = exploit.match(/win\.location = url;/g) || [];
  assert.equal(navs.length, 2, "expected exactly two navigations to the same url");
});

test("attacker exposes connect-back endpoints and both exploit pages", () => {
  for (const ep of ['"/"', '"/solution"', '"/debug"', '"/leak"', '"/flag"']) {
    assert.ok(server.includes(ep), `missing endpoint ${ep}`);
  }
});

test("skeleton ships incomplete TODO blocks for the student", () => {
  const todos = skeleton.match(/TODO\(cp2\) B[1-4]/g) || [];
  assert.equal(new Set(todos).size, 4, "expected 4 distinct TODO(cp2) blocks B1-B4");
  assert.ok(skeleton.includes("index.solution.html") || skeleton.includes("/solution"),
    "skeleton should point students at the solution reference");
});

test("bot flag format is FLAG{...}, not SECCON{...}", () => {
  const codeOnly = botConf.replace(/\/\/[^\n]*/g, "");
  assert.ok(codeOnly.includes("/^FLAG\\{[a-z_]+\\}$/"));
  assert.ok(!codeOnly.includes("SECCON"), "flag validator must not reference SECCON");
});

test("bot creates the flag note in an isolated browser context", () => {
  assert.ok(botConf.includes("createBrowserContext()"));
  assert.ok(botConf.includes("flag.value"));
});
