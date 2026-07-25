// Isolation guard: the attack lives on an internal-only network with no Internet,
// and only the GUI browser is exposed to the host. Static check (no Docker).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const compose = readFileSync(join(root, "docker-compose.yml"), "utf8");

test("attack network is internal-only (no egress)", () => {
  assert.match(compose, /lab06-internal:\s*\n\s*internal:\s*true/);
});

test("victim/attacker/bot/dns are not published to the host", () => {
  // Only the `browser` service maps a host port (127.0.0.1:3001). No other
  // service should have a `ports:` mapping — they talk over the internal net only.
  const publishedPorts = compose.match(/published:/g) || [];
  assert.equal(publishedPorts.length, 1, "exactly one published port (browser GUI) expected");
  assert.match(compose, /host_ip:\s*127\.0\.0\.1/, "GUI must be loopback-only");
});
