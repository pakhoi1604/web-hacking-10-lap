const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { handleRequest } = require('../victim/server');

function request(host, target, headers = {}) {
  const response = {
    statusCode: 0,
    headers: {},
    body: Buffer.alloc(0),
    writeHead(statusCode, responseHeaders) {
      this.statusCode = statusCode;
      this.headers = Object.fromEntries(
        Object.entries(responseHeaders).map(([key, value]) => [key.toLowerCase(), value])
      );
    },
    end(body) {
      this.body = Buffer.isBuffer(body) ? body : Buffer.from(String(body || ''));
    }
  };

  handleRequest({
    method: 'GET',
    url: target,
    headers: {
      host,
      ...Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]))
    }
  }, response);

  return response;
}

function loginShape(response) {
  return {
    statusCode: response.statusCode,
    cacheControl: response.headers['cache-control'],
    contentType: response.headers['content-type'],
    contentLength: response.headers['content-length'],
    body: response.body.toString('utf8')
  };
}

test('role seed routes set the exact host-only paper_role cookie attributes', () => {
  const response = request('auth.victim.test', '/lab/session/admin');
  assert.equal(response.statusCode, 303);
  assert.equal(response.headers.location, '/lab');

  const cookie = response.headers['set-cookie'];
  assert.match(cookie, /^paper_role=admin;/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.doesNotMatch(cookie, /Domain=/i);
  assert.doesNotMatch(cookie, /Secure/i);
});

test('victim code has no attacker-origin dependency', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'victim', 'server.js'), 'utf8');
  assert.doesNotMatch(source, /attacker\.test/);
});

test('admin and user login responses differ only by Location', () => {
  const adminSeed = request('auth.victim.test', '/lab/session/admin');
  const userSeed = request('auth.victim.test', '/lab/session/user');
  const admin = request('auth.victim.test', '/login?cb=admin', {
    Cookie: adminSeed.headers['set-cookie'].split(';')[0]
  });
  const user = request('auth.victim.test', '/login?cb=user', {
    Cookie: userSeed.headers['set-cookie'].split(';')[0]
  });

  assert.equal(admin.statusCode, 303);
  assert.equal(user.statusCode, 303);
  assert.equal(admin.headers.location, 'http://admin.victim.test/0');
  assert.equal(user.headers.location, 'http://app.victim.test/0');
  assert.deepEqual(loginShape(admin), loginShape(user));
});

test('missing or invalid role receives 400', () => {
  const missing = request('auth.victim.test', '/login');
  const invalid = request('auth.victim.test', '/login', {
    Cookie: 'paper_role=guest'
  });

  assert.equal(missing.statusCode, 400);
  assert.equal(invalid.statusCode, 400);
});

test('admin and app landing responses are byte-equivalent', () => {
  const admin = request('admin.victim.test', '/0');
  const app = request('app.victim.test', '/0');

  assert.equal(admin.statusCode, 200);
  assert.equal(app.statusCode, 200);
  assert.equal(admin.headers['cache-control'], app.headers['cache-control']);
  assert.equal(admin.headers['content-type'], app.headers['content-type']);
  assert.deepEqual(admin.body, app.body);
});

test('victim code has no role-sensitive delay primitive', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'victim', 'server.js'), 'utf8');
  assert.doesNotMatch(source, /setTimeout|setInterval|Atomics\.wait|sleep|delay/i);
});

test('compose does not publish victim ports to the host', () => {
  const compose = fs.readFileSync(path.join(__dirname, '..', 'docker-compose.yml'), 'utf8');
  const lines = compose.split('\n');
  const start = lines.findIndex((line) => line === '  victim:');
  assert.notEqual(start, -1);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^  [a-z][a-z-]*:$/.test(line) || line === 'networks:') {
      break;
    }
    body.push(line);
  }
  const victimBlock = `${body.join('\n')}\n`;
  assert.doesNotMatch(victimBlock, /\n    ports:/);
  assert.match(victimBlock, /\n    expose:/);
});
