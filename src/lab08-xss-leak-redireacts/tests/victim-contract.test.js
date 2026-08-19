const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const test = require('node:test');
const { handleRequest } = require('../victim/server');

async function request(host, target, options = {}) {
  const body = options.body || '';
  const headers = { host, ...(options.headers || {}) };
  const req = Readable.from(body ? [body] : []);
  req.method = options.method || 'GET';
  req.url = target;
  req.headers = headers;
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
    end(responseBody) {
      this.body = Buffer.isBuffer(responseBody) ? responseBody : Buffer.from(String(responseBody || ''));
    }
  };
  await handleRequest(req, response);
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

test('login page replaces learner-facing role seed links with a credential form', async () => {
  const response = await request('auth.victim.test', '/lab');
  const html = response.body.toString('utf8');

  assert.equal(response.statusCode, 200);
  assert.match(html, /<form[^>]+action="\/session\/login"[^>]+method="post"/i);
  assert.match(html, /name="username"/);
  assert.match(html, /name="password"/);
  assert.match(html, /admin\s*\/\s*admin/);
  assert.match(html, /user\s*\/\s*user/);
  assert.doesNotMatch(html, /\/lab\/session\/(?:admin|user)/);
});

test('admin and user credentials set the exact host-only paper_role cookie and redirect to their dashboards', async () => {
  const admin = await login('admin', 'admin');
  const user = await login('user', 'user');

  for (const [role, response, location] of [
    ['admin', admin, 'http://admin.victim.test/dashboard'],
    ['user', user, 'http://app.victim.test/dashboard']
  ]) {
    assert.equal(response.statusCode, 303);
    assert.equal(response.headers.location, location);
    const cookie = response.headers['set-cookie'];
    assert.match(cookie, new RegExp(`^paper_role=${role};`));
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.doesNotMatch(cookie, /Domain=/i);
    assert.doesNotMatch(cookie, /Secure/i);
  }
});

test('invalid credentials return a first-party error path without a role cookie', async () => {
  const submission = await login('admin', 'wrong');
  const page = await request('auth.victim.test', submission.headers.location);

  assert.equal(submission.statusCode, 303);
  assert.equal(submission.headers.location, '/lab?error=invalid-credentials');
  assert.equal(submission.headers['set-cookie'], undefined);
  assert.equal(page.statusCode, 200);
  assert.match(page.body.toString('utf8'), /Tên đăng nhập hoặc mật khẩu không đúng/);
});

test('logout accepts every first-party origin, clears the role cookie, and returns to login', async () => {
  for (const origin of [
    'http://auth.victim.test',
    'http://admin.victim.test',
    'http://app.victim.test'
  ]) {
    const response = await request('auth.victim.test', '/session/logout', {
      method: 'POST',
      headers: { origin, cookie: 'paper_role=admin' }
    });

    assert.equal(response.statusCode, 303);
    assert.equal(response.headers.location, 'http://auth.victim.test/lab');
    assert.match(response.headers['set-cookie'], /^paper_role=;/);
    assert.match(response.headers['set-cookie'], /HttpOnly/);
    assert.match(response.headers['set-cookie'], /SameSite=Lax/);
    assert.match(response.headers['set-cookie'], /Max-Age=0/);
  }
});

test('logout rejects an attacker-origin form without clearing the role cookie', async () => {
  const response = await request('auth.victim.test', '/session/logout', {
    method: 'POST',
    headers: {
      origin: 'http://attacker.test',
      cookie: 'paper_role=admin'
    }
  });

  assert.equal(response.statusCode, 403);
  assert.equal(response.headers['set-cookie'], undefined);
});

test('form endpoint rejects cross-origin submissions, unsupported content types, and bounded oversized bodies', async () => {
  const crossOrigin = await request('auth.victim.test', '/session/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      origin: 'http://attacker.test'
    },
    body: 'username=admin&password=admin'
  });
  const wrongType = await request('auth.victim.test', '/session/login', {
    method: 'POST',
    headers: { 'content-type': 'text/plain', origin: 'http://auth.victim.test' },
    body: 'username=admin&password=admin'
  });
  const suffixedType = await request('auth.victim.test', '/session/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded-invalid',
      origin: 'http://auth.victim.test'
    },
    body: 'username=admin&password=admin'
  });
  const oversized = await request('auth.victim.test', '/session/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      origin: 'http://auth.victim.test'
    },
    body: `username=admin&password=${'x'.repeat(3000)}`
  });

  assert.equal(crossOrigin.statusCode, 403);
  assert.equal(wrongType.statusCode, 415);
  assert.equal(suffixedType.statusCode, 415);
  assert.equal(oversized.statusCode, 413);
  assert.equal(crossOrigin.headers['set-cookie'], undefined);
  assert.equal(wrongType.headers['set-cookie'], undefined);
  assert.equal(suffixedType.headers['set-cookie'], undefined);
  assert.equal(oversized.headers['set-cookie'], undefined);
});

test('admin and user /login responses differ only by Location', async () => {
  const adminSeed = await login('admin', 'admin');
  const userSeed = await login('user', 'user');
  const admin = await request('auth.victim.test', '/login?cb=admin', {
    headers: { cookie: adminSeed.headers['set-cookie'].split(';')[0] }
  });
  const user = await request('auth.victim.test', '/login?cb=user', {
    headers: { cookie: userSeed.headers['set-cookie'].split(';')[0] }
  });

  assert.equal(admin.headers.location, 'http://admin.victim.test/dashboard');
  assert.equal(user.headers.location, 'http://app.victim.test/dashboard');
  assert.deepEqual(loginShape(admin), loginShape(user));
});

test('missing or invalid role still receives 400', async () => {
  const missing = await request('auth.victim.test', '/login');
  const invalid = await request('auth.victim.test', '/login', {
    headers: { cookie: 'paper_role=guest' }
  });

  assert.equal(missing.statusCode, 400);
  assert.equal(invalid.statusCode, 400);
});

test('role dashboards have matching HTTP shape with no role-specific resources', async () => {
  const admin = await request('admin.victim.test', '/dashboard');
  const user = await request('app.victim.test', '/dashboard');
  const adminHtml = admin.body.toString('utf8');
  const userHtml = user.body.toString('utf8');

  assert.equal(admin.statusCode, 200);
  assert.equal(user.statusCode, 200);
  assert.equal(admin.headers['cache-control'], user.headers['cache-control']);
  assert.equal(admin.headers['content-type'], user.headers['content-type']);
  assert.equal(admin.headers['content-length'], user.headers['content-length']);
  assert.match(adminHtml, /Xin chào, Admin/);
  assert.match(userHtml, /Xin chào, User /);
  assert.match(adminHtml, /<form action="http:\/\/auth\.victim\.test\/session\/logout" method="post">/);
  assert.match(adminHtml, />Đăng xuất</);
  assert.doesNotMatch(adminHtml, /<(?:img|script|link|iframe|video|audio)\b/i);
  assert.doesNotMatch(userHtml, /<(?:img|script|link|iframe|video|audio)\b/i);
});

test('victim code has no attacker-origin dependency or role-sensitive delay primitive', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'victim', 'server.js'), 'utf8');
  assert.doesNotMatch(source, /attacker\.test/);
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
