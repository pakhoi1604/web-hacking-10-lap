const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {
  CLOCK_DELAY_MS,
  COMPARATOR_HOST,
  HOLDER_HOSTS,
  LOW_CLOCK_HOST,
  SOCKETLIMIT,
  createServer,
  handleRequest
} = require('../attacker/server');

function request(host, target) {
  const req = new EventEmitter();
  req.method = 'GET';
  req.url = target;
  req.headers = { host };

  const response = {
    statusCode: 0,
    headers: {},
    ended: false,
    body: Buffer.alloc(0),
    writeHead(statusCode, responseHeaders) {
      this.statusCode = statusCode;
      this.headers = Object.fromEntries(
        Object.entries(responseHeaders).map(([key, value]) => [key.toLowerCase(), value])
      );
    },
    end(body) {
      this.ended = true;
      this.body = Buffer.isBuffer(body) ? body : Buffer.from(String(body || ''));
    }
  };

  handleRequest(req, response);
  return { req, response };
}

test('attacker exposes the fixed upstream-style constants', () => {
  assert.equal(SOCKETLIMIT, 255);
  assert.equal(CLOCK_DELAY_MS, 500);
  assert.equal(HOLDER_HOSTS.size, 255);
  assert.equal(COMPARATOR_HOST, 'ajjjjjjj.attacker.test');
  assert.equal(LOW_CLOCK_HOST, '00000000000000000000.attacker.test');
  assert.ok(HOLDER_HOSTS.has('sleep0.attacker.test'));
  assert.ok(HOLDER_HOSTS.has('sleep254.attacker.test'));
});

test('holder and blocker routes emit no early response headers', () => {
  const holder = request('sleep0.attacker.test', '/360?cb=1');
  const blocker = request('sleep1234.attacker.test', '/360?cb=2');

  assert.equal(holder.response.statusCode, 0);
  assert.equal(holder.response.ended, false);
  assert.equal(blocker.response.statusCode, 0);
  assert.equal(blocker.response.ended, false);

  holder.req.emit('close');
  blocker.req.emit('close');
  assert.equal(holder.response.statusCode, 0);
  assert.equal(blocker.response.statusCode, 0);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'attacker', 'server.js'), 'utf8'), /HOLD_TIMEOUT_MS = 360000/);
});

test('comparator commits a minimal document and favicon stays empty', () => {
  const comparator = request('ajjjjjjj.attacker.test', '/ajjjjjjj?cb=1');
  const favicon = request('attacker.test', '/favicon.ico');

  assert.equal(comparator.response.statusCode, 200);
  assert.equal(comparator.response.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(favicon.response.statusCode, 204);
  assert.equal(comparator.response.headers['cache-control'], 'no-store');
});

test('low clock endpoint preserves the upstream 500 ms route', () => {
  const clock = request('00000000000000000000.attacker.test', '/ssleep/500?cb=1');
  assert.equal(clock.response.statusCode, 0);
  assert.equal(clock.response.ended, false);
});

test('server is configured for at least 260 concurrent connections', () => {
  const server = createServer();
  assert.ok(server.maxConnections >= 260);
  assert.equal(server.requestTimeout, 0);
  server.close();
});

test('server emits external active-request and distinct-socket watchdog telemetry', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'server.js'), 'utf8');
  assert.match(source, /trace\('watchdog'\)/);
  assert.match(source, /activeRequests: activeRequests\.size/);
  assert.match(source, /distinctSockets: sockets\.size/);
  assert.match(source, /trace\('request-open'/);
  assert.match(source, /trace\('socket-open'\)/);
});

test('compose gives attacker no host port and nofile >= 4096', () => {
  const compose = fs.readFileSync(path.join(__dirname, '..', 'docker-compose.yml'), 'utf8');
  const lines = compose.split('\n');
  const start = lines.findIndex((line) => line === '  attacker:');
  assert.notEqual(start, -1);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^  [a-z][a-z-]*:$/.test(line) || line === 'networks:') {
      break;
    }
    body.push(line);
  }
  const attackerBlock = `${body.join('\n')}\n`;
  assert.doesNotMatch(attackerBlock, /\n    ports:/);
  assert.match(attackerBlock, /nofile:/);
  assert.match(attackerBlock, /soft:\s*4096/);
  assert.match(attackerBlock, /hard:\s*4096/);
});

test('PoC preserves the upstream-adapted redirect-host choreography and rejects new data paths', () => {
  const poc = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'poc.html'), 'utf8');
  assert.match(poc, /SOCKETLIMIT\s*=\s*255/);
  assert.match(poc, /Start upstream-adapted PoC/);
  assert.match(poc, /sleep\$\{index\}\.attacker\.test/);
  assert.match(poc, /00000000000000000000\.attacker\.test\/ssleep\/500/);
  assert.match(poc, /w\.location = cacheBust\(VICTIM_URL\)/);
  assert.match(poc, /const comparator = loadIframe\(COMPARATOR_URL, 'win1'\)/);
  assert.match(poc, /void loadIframe\(LOW_CLOCK_URL, 'win2'\)/);
  assert.match(poc, /block = fetchSleepLong\(1234\)/);
  assert.match(poc, /await sleep\(500\)/);
  assert.match(poc, /location = 'about:blank'/);
  assert.match(poc, /window\.open\(`\$\{location\.href\}#1`, '_blank'\)/);
  assert.match(poc, /if \(!w\) \{\s+log\('popup precondition failed'\)/);
  assert.match(poc, /if \(location\.hash && window\.opener\) \{\s+w = window\.opener;\s+main\(\)/);
  const index = fs.readFileSync(path.join(__dirname, '..', 'attacker', 'public', 'index.html'), 'utf8');
  assert.match(index, /<a href="\/poc\.html">Open upstream-adapted PoC<\/a>/);
  assert.doesNotMatch(index, /target="_blank"|rel="noopener"/);
  assert.match(poc, /globalThis\.crypto\?\.randomUUID\?\.\(\)/);
  assert.match(poc, /cacheBustCounter/);
  assert.match(poc, /AbortController/);
  assert.match(poc, /window\.open/);
  assert.match(poc, /document\.createElement\('iframe'\)/);
  assert.match(poc, /result\s*>\s*500/);
  assert.doesNotMatch(poc, /Prime pool|Run redirect-host gate|clock500/);
  assert.doesNotMatch(poc, /document\.cookie|localStorage|sessionStorage/);
  assert.doesNotMatch(poc, /observer|netlog|verdict|retry/i);
  assert.doesNotMatch(poc, /role/i);
});
