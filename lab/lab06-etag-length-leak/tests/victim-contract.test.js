import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "victim/index.js"), "utf8");
const ejs = readFileSync(join(root, "victim/views/index.ejs"), "utf8");

test("victim keeps Express's default weak ETag (the leak primitive)", () => {
  // Must NOT disable etag; the size-hex weak ETag is the side channel.
  assert.ok(!/etag['"]?\s*,\s*false/.test(src), "etag must not be disabled");
  assert.ok(!src.includes('set("etag", false)'));
});

test("victim never sets Cache-Control (browser heuristically revalidates)", () => {
  const codeOnly = src.replace(/\/\/[^\n]*/g, "");
  assert.ok(!/Cache-Control/i.test(codeOnly), "victim must not set Cache-Control");
});

test("session cookie does not set sameSite (default Lax + Lax-POST 2min)", () => {
  // Ignore comments; only a real `sameSite:` property would change behavior.
  const codeOnly = src.replace(/\/\/[^\n]*/g, "");
  assert.ok(!/sameSite\s*:/i.test(codeOnly), "must rely on default SameSite, not set it");
});

test("search filters notes by substring includes(query)", () => {
  assert.match(src, /\.filter\(\(note\)\s*=>\s*note\.includes\(query\)\)/);
});

test("POST /new stores a note (CSRF sink) capped at 1024", () => {
  assert.match(src, /post\("\/new"/);
  assert.match(src, /slice\(0,\s*1024\)/);
});

test("EJS renders one <li> per note with the indentation the exploit expects", () => {
  // exploit's `part` = "\n        <li>" + "</li>\n      "
  assert.ok(ejs.includes("        <li><%= note %></li>"));
});

test("victim reflects rpad HTML-escaped (variant B GET response-size lever)", () => {
  // index.js reads `rpad` and passes it to the view (does not touch note filter).
  assert.match(src, /rpad\s*=\s*""/, "GET / must read rpad with a default");
  assert.match(src, /render\("index",\s*\{[^}]*rpad/, "rpad must be passed to the view");
  // The view MUST escape rpad (<%= %>), never raw-interpolate it (<%- %>) -> no XSS.
  assert.match(ejs, /<%=\s*rpad\s*%>/, "rpad must be reflected escaped");
  // Guarded so it renders only when non-empty -> default page (variant A) unchanged.
  assert.match(ejs, /<%\s*if\s*\(typeof rpad[^%]*\)\s*\{/, "rpad must be guarded");
  assert.ok(!/<%-[^%]*rpad/.test(ejs), "rpad must NOT be raw-interpolated (<%- %>)");
});
