const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const test = require('node:test');
const { handleRequest } = require('../defense/server');

async function request(host, target, options = {}) {
  const body = options.body || '';
  const req = Readable.from(body ? [body] : []);
  req.method = options.method || 'GET';
  req.url = target;
  req.headers = { host, ...(options.headers || {}) };
  const response = {
    statusCode: 0,
    headers: {},
    body: Buffer.alloc(0),
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
    },
    end(body) {
      this.body = Buffer.isBuffer(body) ? body : Buffer.from(String(body || ''));
    }
  };
  await handleRequest(req, response);
  return response;
}

async function login(username, password) {
  return request('auth.victim.test', '/session/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      origin: 'http://auth.victim.test'
    },
    body: new URLSearchParams({ username, password }).toString()
  });
}

test('defense login and /login use one common auth-host destination for both roles', async () => {
  const adminLogin = await login('admin', 'admin');
  const userLogin = await login('user', 'user');
  const adminRedirect = await request('auth.victim.test', '/login', {
    headers: { cookie: adminLogin.headers['set-cookie'].split(';')[0] }
  });
  const userRedirect = await request('auth.victim.test', '/login', {
    headers: { cookie: userLogin.headers['set-cookie'].split(';')[0] }
  });

  for (const response of [adminLogin, userLogin, adminRedirect, userRedirect]) {
    assert.equal(response.statusCode, 303);
    assert.equal(response.headers.location, 'http://auth.victim.test/dashboard');
  }
  assert.equal(adminRedirect.headers['content-length'], userRedirect.headers['content-length']);
  assert.equal(adminRedirect.body.toString('utf8'), userRedirect.body.toString('utf8'));
});

test('defense dashboard authorizes server-side without a role-dependent redirect or resource', async () => {
  const adminLogin = await login('admin', 'admin');
  const userLogin = await login('user', 'user');
  const admin = await request('auth.victim.test', '/dashboard', {
    headers: { cookie: adminLogin.headers['set-cookie'].split(';')[0] }
  });
  const user = await request('auth.victim.test', '/dashboard', {
    headers: { cookie: userLogin.headers['set-cookie'].split(';')[0] }
  });

  assert.equal(admin.statusCode, 200);
  assert.equal(user.statusCode, 200);
  assert.equal(admin.headers.location, undefined);
  assert.equal(user.headers.location, undefined);
  assert.equal(admin.headers['content-length'], user.headers['content-length']);
  assert.doesNotMatch(admin.body.toString('utf8'), /<(?:img|script|link|iframe|video|audio)\b/i);
  assert.doesNotMatch(user.body.toString('utf8'), /<(?:img|script|link|iframe|video|audio)\b/i);
});

test('forged, unknown, and malformed session cookies cannot authorize a defense role', async () => {
  for (const cookie of [
    'paper_session=admin',
    'paper_session=unknown-session-id',
    'paper_session=%'
  ]) {
    const response = await request('auth.victim.test', '/dashboard', { headers: { cookie } });
    assert.equal(response.statusCode, 400);
    assert.doesNotMatch(response.body.toString('utf8'), /Xin chào/);
  }
});

test('secure Compose overlay replaces only the victim build context with defense', () => {
  const overlay = fs.readFileSync(path.join(__dirname, '..', 'docker-compose.secure.yml'), 'utf8');
  assert.match(overlay, /^services:\n  victim:\n    build: \.\/defense\n$/);
  assert.doesNotMatch(overlay, /ports:|networks:|attacker:|browser:|dns:/);
});

test('defense has no attacker dependency or timing primitive', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'defense', 'server.js'), 'utf8');
  assert.doesNotMatch(source, /attacker\.test/);
  assert.doesNotMatch(source, /setTimeout|setInterval|Atomics\.wait|sleep|delay/i);
});
