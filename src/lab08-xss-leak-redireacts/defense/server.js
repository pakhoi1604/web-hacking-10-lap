// Victim fixture for the Lab08 redirect-host XS-Leak exercise.
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number.parseInt(process.env.PORT || '80', 10);
const AUTH_HOST = 'auth.victim.test';
const ADMIN_HOST = 'admin.victim.test';
const APP_HOST = 'app.victim.test';
const COOKIE_NAME = 'paper_session';
const MAX_FORM_BYTES = 2048;
const LAB_HTML = fs.readFileSync(path.join(__dirname, 'public', 'lab.html'), 'utf8');
const ALLOWED_HOSTS = new Set([AUTH_HOST, ADMIN_HOST, APP_HOST]);
const ACCOUNTS = Object.freeze({
  admin: { password: 'admin', role: 'admin' },
  user: { password: 'user', role: 'user' }
});
const DASHBOARD_URL = `http://${AUTH_HOST}/dashboard`;
const REDIRECT_TARGETS = Object.freeze({
  admin: DASHBOARD_URL,
  user: DASHBOARD_URL
});
const FIRST_PARTY_FORM_ORIGINS = new Set([
  `http://${AUTH_HOST}`,
  `http://${ADMIN_HOST}`,
  `http://${APP_HOST}`
]);
const sessions = new Map();

function hostOf(req) {
  return String(req.headers.host || '').toLowerCase().split(':')[0];
}

function send(res, status, headers, body) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  res.writeHead(status, {
    'Content-Length': payload.length,
    ...headers
  });
  res.end(payload);
}

function parseCookies(header) {
  const cookies = new Map();
  for (const part of String(header || '').split(';')) {
    const [rawName, ...rawValue] = part.trim().split('=');
    if (!rawName || rawValue.length === 0) {
      continue;
    }
    try {
      cookies.set(rawName, decodeURIComponent(rawValue.join('=')));
    } catch {
      // A malformed Cookie header is an invalid session, never a server error.
    }
  }
  return cookies;
}

function roleCookie(req) {
  const sessionId = parseCookies(req.headers.cookie).get(COOKIE_NAME);
  return sessionId ? sessions.get(sessionId)?.role || null : null;
}

function loginPage(error = '') {
  const message = error
    ? '<p class="form-error" role="alert">Tên đăng nhập hoặc mật khẩu không đúng.</p>'
    : '';
  return LAB_HTML.replace('{{LOGIN_ERROR}}', message);
}

function dashboard(role) {
  // Both role labels are five characters to keep the response length identical.
  const roleLabel = role === 'admin' ? 'Admin' : 'User ';
  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Lab08 ${roleLabel}</title>
    <style>
      :root { color-scheme: light; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
      body { align-items: center; background: #f4f7fb; color: #132238; display: grid; margin: 0; min-height: 100vh; padding: 24px; }
      main { background: #fff; border: 1px solid #dbe3ef; border-radius: 18px; box-shadow: 0 18px 44px rgb(19 34 56 / 10%); margin: auto; max-width: 560px; padding: 40px; width: min(100%, 560px); }
      .eyebrow { color: #3d5c86; font-size: .8rem; font-weight: 700; letter-spacing: .09em; margin: 0 0 10px; text-transform: uppercase; }
      h1 { font-size: clamp(1.75rem, 4vw, 2.4rem); margin: 0 0 12px; }
      p { line-height: 1.6; margin: 0; }
      .notice { background: #edf5ff; border-left: 4px solid #2f6fbe; border-radius: 8px; margin-top: 26px; padding: 16px; }
      form { margin-top: 24px; }
      button { background: #173f5f; border: 1px solid #173f5f; border-radius: 7px; color: #fff; cursor: pointer; font: inherit; font-weight: 700; padding: 11px 16px; }
      button:hover { background: #102f49; }
      button:focus-visible { outline: 3px solid #d87835; outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main>
      <p class="eyebrow">Lab08 · Toy dashboard</p>
      <h1>Xin chào, ${roleLabel}</h1>
      <p>Bạn đã đăng nhập vào dashboard mô phỏng của bài lab.</p>
      <p class="notice">Role của phiên này chỉ dùng cho môi trường Docker cục bộ.</p>
      <form action="http://${AUTH_HOST}/session/logout" method="post">
        <button type="submit">Đăng xuất</button>
      </form>
    </main>
  </body>
</html>`;
}

function setRole(res, role) {
  const sessionId = crypto.randomBytes(32).toString('base64url');
  sessions.set(sessionId, { role });
  const cookie = `${COOKIE_NAME}=${sessionId}; Path=/; HttpOnly; SameSite=Lax`;
  send(res, 303, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    'Location': REDIRECT_TARGETS[role],
    'Set-Cookie': cookie
  }, 'logged in\n');
}

function redirectForRole(res, role) {
  send(res, 303, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    'Location': REDIRECT_TARGETS[role]
  }, 'see other\n');
}

function readUrlEncodedForm(req) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!/^application\/x-www-form-urlencoded(?:\s*;|$)/.test(contentType)) {
      reject({ status: 415, message: 'unsupported form type' });
      return;
    }

    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_FORM_BYTES) {
        reject({ status: 413, message: 'form too large' });
        req.resume();
        return;
      }
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => {
      if (size > MAX_FORM_BYTES) {
        return;
      }
      try {
        resolve(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject({ status: 400, message: 'invalid form body' });
      }
    });
    req.on('error', () => reject({ status: 400, message: 'invalid form body' }));
  });
}

function formFailure(res, status, body) {
  send(res, status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8'
  }, `${body}\n`);
}

function badRole(res) {
  formFailure(res, 400, 'invalid role');
}

function notFound(res) {
  formFailure(res, 404, 'not found');
}

async function handleLoginSubmission(req, res) {
  if (req.headers.origin !== `http://${AUTH_HOST}`) {
    formFailure(res, 403, 'cross-origin form blocked');
    return;
  }

  let form;
  try {
    form = await readUrlEncodedForm(req);
  } catch (error) {
    formFailure(res, error.status || 400, error.message || 'invalid form body');
    return;
  }

  const username = form.get('username');
  const password = form.get('password');
  const account = ACCOUNTS[username];
  if (!account || account.password !== password) {
    send(res, 303, {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
      'Location': '/lab?error=invalid-credentials'
    }, 'invalid credentials\n');
    return;
  }
  setRole(res, account.role);
}

function handleLogout(req, res) {
  if (!FIRST_PARTY_FORM_ORIGINS.has(req.headers.origin)) {
    formFailure(res, 403, 'cross-origin form blocked');
    return;
  }
  const sessionId = parseCookies(req.headers.cookie).get(COOKIE_NAME);
  if (sessionId) {
    sessions.delete(sessionId);
  }
  send(res, 303, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    'Location': `http://${AUTH_HOST}/lab`,
    'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  }, 'logged out\n');
}

async function handleRequest(req, res) {
  const host = hostOf(req);
  const url = new URL(req.url, `http://${host || AUTH_HOST}`);

  if (!ALLOWED_HOSTS.has(host)) {
    formFailure(res, 421, 'unknown host');
    return;
  }

  if (url.pathname === '/healthz') {
    formFailure(res, 200, 'ok');
    return;
  }

  if (host === AUTH_HOST) {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/lab')) {
      send(res, 200, {
        'Cache-Control': 'no-store',
        'Content-Type': 'text/html; charset=utf-8'
      }, loginPage(url.searchParams.get('error') === 'invalid-credentials'));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/session/login') {
      await handleLoginSubmission(req, res);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/session/logout') {
      handleLogout(req, res);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/login') {
      const role = roleCookie(req);
      if (!role) {
        badRole(res);
        return;
      }
      redirectForRole(res, role);
      return;
    }
  }

  if (host === AUTH_HOST && req.method === 'GET' && url.pathname === '/dashboard') {
    const expectedRole = roleCookie(req);
    if (!expectedRole) {
      badRole(res);
      return;
    }
    send(res, 200, {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/html; charset=utf-8'
    }, dashboard(expectedRole));
    return;
  }

  notFound(res);
}

function createServer() {
  return http.createServer(handleRequest);
}

if (require.main === module) {
  createServer().listen(PORT, '0.0.0.0');
}

module.exports = { ACCOUNTS, COOKIE_NAME, REDIRECT_TARGETS, createServer, handleRequest };
