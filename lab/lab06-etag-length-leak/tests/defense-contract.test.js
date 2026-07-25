import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const defense = readFileSync(join(root, "defense/index.js"), "utf8");
const secure = readFileSync(join(root, "docker-compose.secure.yml"), "utf8");
const codeOnly = defense.replace(/\/\/[^\n]*/g, "");

test("L1 — defense disables the ETag validator", () => {
  assert.match(codeOnly, /\.set\("etag",\s*false\)/);
});

test("L2 — defense sets Cache-Control: no-store", () => {
  assert.match(codeOnly, /Cache-Control["']\s*,\s*["']no-store/);
});

test("L3 — defense pins the session cookie to SameSite=Strict", () => {
  assert.match(codeOnly, /sameSite:\s*["']strict["']/);
});

test("defense keeps the vulnerable app's behaviour (filter + POST /new)", () => {
  assert.match(codeOnly, /note\.includes\(query\)/);
  assert.match(codeOnly, /post\("\/new"/);
});

test("secure overlay swaps the web service to the defense build", () => {
  assert.match(secure, /web:\s*[\s\S]*build:\s*\.\/defense/);
});
