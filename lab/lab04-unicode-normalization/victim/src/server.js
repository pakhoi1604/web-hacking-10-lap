const express = require('express');
const crypto = require('crypto');
const path = require('path');
const {
  analyzeText,
  canonicalRouteSlug,
  escapeHtml,
  insecureRouteSlug,
} = require('./security');
const { createStore } = require('./store');

const SCHOLARSHIP_FLAG = 'FLAG{unicode_scholarship_review_route_mismatch}';
const SESSION_COOKIE = 'lab04_session';

function extractRawDocsSegment(originalUrl) {
  const pathOnly = String(originalUrl).split('?')[0];
  return pathOnly.slice('/docs/'.length);
}

function parseCookies(header) {
  return String(header || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((cookies, part) => {
      const index = part.indexOf('=');
      if (index === -1) return cookies;
      cookies[part.slice(0, index)] = decodeURIComponent(part.slice(index + 1));
      return cookies;
    }, {});
}

function sessionCookie(token) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`;
}

function expiredSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function createApp() {
  const app = express();
  const mode = process.env.LAB_MODE || 'insecure';
  const store = createStore(mode);
  const sessions = new Map();

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', (req, res) => {
    res.json({
      ok: true,
      service: 'lab04-unicode-normalization',
      mode,
    });
  });

  app.get('/api/inspect', (req, res) => {
    res.json({
      ok: true,
      mode,
      diagnostic: analyzeText(req.query.value || ''),
    });
  });

  app.post('/api/register', (req, res) => {
    const result = store.register(req.body || {});
    res.status(result.status || (result.ok ? 201 : 400)).json(result);
  });

  app.post('/api/login', (req, res) => {
    const result = store.login(req.body || {});
    if (!result.ok) {
      return res.status(result.status || 400).json(result);
    }

    const token = crypto.randomUUID();
    sessions.set(token, {
      token,
      account: result.account,
      createdAt: new Date().toISOString(),
    });
    res.setHeader('Set-Cookie', sessionCookie(token));
    return res.status(200).json({
      ...result,
      session: {
        token,
        account: result.account,
      },
    });
  });

  function currentSession(req) {
    const cookies = parseCookies(req.get('cookie'));
    const token = req.get('x-lab-session') || cookies[SESSION_COOKIE] || '';
    return sessions.get(token) || null;
  }

  app.get('/api/session', (req, res) => {
    const session = currentSession(req);
    if (!session) {
      return res.status(401).json({
        ok: false,
        mode,
        error: 'login required',
      });
    }

    return res.json({
      ok: true,
      mode,
      session: {
        account: session.account,
        createdAt: session.createdAt,
      },
    });
  });

  app.post('/api/logout', (req, res) => {
    const cookies = parseCookies(req.get('cookie'));
    const token = req.get('x-lab-session') || cookies[SESSION_COOKIE] || '';
    if (token) sessions.delete(token);
    res.setHeader('Set-Cookie', expiredSessionCookie());
    res.json({ ok: true, mode });
  });

  app.get('/api/accounts', (req, res) => {
    res.json({
      ok: true,
      mode,
      accounts: store.listAccounts(),
    });
  });

  app.get('/api/profile/:username', (req, res) => {
    const session = currentSession(req);
    const result = store.profileForSession(session && session.account, req.params.username);
    res.status(result.status || (result.ok ? 200 : 404)).json({
      ...result,
      mode,
      portalArea: 'student-profile',
    });
  });

  app.get('/api/proxy-view', (req, res) => {
    res.json({
      ok: true,
      mode,
      proxy: {
        rawUri: req.get('x-proxy-raw-uri') || null,
        policy: req.get('x-proxy-policy') || 'direct-app-request',
      },
    });
  });

  app.get('/docs/*', (req, res) => {
    const rawSegment = extractRawDocsSegment(req.originalUrl);
    const route = mode === 'secure'
      ? canonicalRouteSlug(rawSegment)
      : insecureRouteSlug(rawSegment);

    const response = {
      ok: route.ok,
      mode,
      proxy: {
        rawUri: req.get('x-proxy-raw-uri') || null,
        policy: req.get('x-proxy-policy') || 'direct-app-request',
      },
      route: {
        rawSegment,
        decoded: route.decoded || null,
        canonical: route.canonical || null,
        error: route.error || null,
      },
    };

    if (!route.ok) {
      return res.status(400).json(response);
    }

    if (mode === 'insecure' && route.canonical === '/admin/scholarship-review') {
      return res.json({
        ...response,
        portalArea: 'admin-scholarship-review',
        lesson: 'proxy checked a student docs path, but the app normalized the slug into the protected scholarship review destination',
        trainingFlag: SCHOLARSHIP_FLAG,
      });
    }

    if (mode === 'insecure' && route.canonical.startsWith('/admin')) {
      return res.json({
        ...response,
        portalArea: 'admin-review',
        lesson: 'proxy checked a student docs path, but the app normalized the slug into an admin route',
        trainingFlag: 'FLAG{unicode_proxy_app_policy_mismatch}',
      });
    }

    return res.json({
      ...response,
      title: `Docs: ${escapeHtml(route.canonical)}`,
      body: 'This document is safe training content.',
    });
  });

  app.get('/admin', (req, res) => {
    res.status(403).json({
      ok: false,
      error: 'admin route is not part of the student path',
      mode,
    });
  });

  app.get('/admin/scholarship-review', (req, res) => {
    res.status(403).json({
      ok: false,
      error: 'scholarship review is admin-only',
      mode,
      portalArea: 'admin-scholarship-review',
    });
  });

  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  });

  return app;
}

module.exports = { createApp, extractRawDocsSegment };
