const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number.parseInt(process.env.PORT || '80', 10);
const AUTH_HOST = 'auth.victim.test';
const ADMIN_HOST = 'admin.victim.test';
const APP_HOST = 'app.victim.test';
const ATTACKER_ORIGIN = 'http://attacker.test';
const COOKIE_NAME = 'paper_role';
const LAB_HTML = fs.readFileSync(path.join(__dirname, 'public', 'lab.html'));
const ALLOWED_HOSTS = new Set([AUTH_HOST, ADMIN_HOST, APP_HOST]);
const REDIRECT_TARGETS = {
  admin: `http://${ADMIN_HOST}/0`,
  user: `http://${APP_HOST}/0`
};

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
    cookies.set(rawName, decodeURIComponent(rawValue.join('=')));
  }
  return cookies;
}

function roleCookie(req) {
  const role = parseCookies(req.headers.cookie).get(COOKIE_NAME);
  return Object.hasOwn(REDIRECT_TARGETS, role) ? role : null;
}

function setRole(res, role) {
  const cookie = `${COOKIE_NAME}=${role}; Path=/; HttpOnly; SameSite=Lax`;
  send(res, 303, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    'Location': `${ATTACKER_ORIGIN}/`,
    'Set-Cookie': cookie
  }, 'role seeded\n');
}

function clearRole(res) {
  send(res, 303, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    'Location': '/lab',
    'Set-Cookie': `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  }, 'role reset\n');
}

function redirectForRole(res, role) {
  send(res, 303, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8',
    'Location': REDIRECT_TARGETS[role]
  }, 'see other\n');
}

function landing(res) {
  send(res, 200, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8'
  }, 'ok\n');
}

function notFound(res) {
  send(res, 404, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8'
  }, 'not found\n');
}

function badRole(res) {
  send(res, 400, {
    'Cache-Control': 'no-store',
    'Content-Type': 'text/plain; charset=utf-8'
  }, 'invalid role\n');
}

function handleRequest(req, res) {
  const host = hostOf(req);
  const url = new URL(req.url, `http://${host || AUTH_HOST}`);

  if (!ALLOWED_HOSTS.has(host)) {
    send(res, 421, {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8'
    }, 'unknown host\n');
    return;
  }

  if (url.pathname === '/healthz') {
    send(res, 200, {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8'
    }, 'ok\n');
    return;
  }

  if (host === AUTH_HOST) {
    if (req.method === 'GET' && url.pathname === '/lab') {
      send(res, 200, {
        'Cache-Control': 'no-store',
        'Content-Type': 'text/html; charset=utf-8'
      }, LAB_HTML);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/lab/session/admin') {
      setRole(res, 'admin');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/lab/session/user') {
      setRole(res, 'user');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/lab/reset') {
      clearRole(res);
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

  if ((host === ADMIN_HOST || host === APP_HOST) && req.method === 'GET' && url.pathname === '/0') {
    landing(res);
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

module.exports = { createServer, handleRequest };
