const express = require('express');
const path = require('path');
const { fetchInsecure, fetchSecure } = require('./redirect-state');
const { curlOnce } = require('./fetcher');

const app = express();
const PORT = process.env.PORT || 3000;
const LAB_MODE = process.env.LAB_MODE || 'insecure';
const EXTERNAL_REDIRECT_DEMOS = new Set(['https://example.com/']);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'public')));

function extractReturnUrl(req) {
  return req.query.return_url || req.body.return_url || '/dashboard';
}

function isLocalReturnUrl(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
}

function localRedirectTarget(value) {
  if (value === '/dashboard' || value === '/health') {
    return value;
  }

  const chapterMatch = value.match(/^\/dashboard\/chapter\/([0-9]+)$/);
  if (chapterMatch) {
    return `/dashboard?chapter=${encodeURIComponent(chapterMatch[1])}`;
  }

  return '/dashboard';
}

function externalRedirectDemoTarget(value) {
  try {
    const parsed = new URL(value);
    const normalized = parsed.toString();

    if (EXTERNAL_REDIRECT_DEMOS.has(normalized)) {
      return normalized;
    }
  } catch {
    return null;
  }

  return null;
}

function parseManifestSafely(response) {
  try {
    const parsed = JSON.parse(response.body);
    if (!parsed || !Array.isArray(parsed.items) || typeof parsed.source !== 'string') {
      throw new Error('schema mismatch');
    }

    return {
      ok: true,
      source: parsed.source,
      itemCount: parsed.items.length,
    };
  } catch {
    return {
      ok: false,
      error: 'upstream manifest is invalid',
    };
  }
}

function diagnosticReport(ctx) {
  return {
    ok: false,
    error: 'upstream diagnostic report',
    capturedAtHop: ctx.errorState.hop,
    reason: ctx.errorState.reason,
    chain: ctx.chain,
  };
}

async function authCallback(req, res) {
  const targetUrl = extractReturnUrl(req);

  if (!targetUrl) {
    return res.status(400).json({ ok: false, error: 'missing return_url parameter' });
  }

  if (isLocalReturnUrl(targetUrl)) {
    return res.redirect(303, localRedirectTarget(targetUrl));
  }

  const externalDemoTarget = externalRedirectDemoTarget(targetUrl);
  if (externalDemoTarget) {
    return res.redirect(303, externalDemoTarget);
  }

  try {
    const fetcher = LAB_MODE === 'secure' ? fetchSecure : fetchInsecure;
    const { ctx, finalResponse } = await fetcher(targetUrl);

    if (ctx.errorState) {
      return res.status(502).json(diagnosticReport(ctx));
    }

    const result = parseManifestSafely(finalResponse);
    return res.status(result.ok ? 200 : 502).json(result);
  } catch (err) {
    const status = err.status || 502;
    const message = LAB_MODE === 'secure' && status >= 500
      ? 'upstream manifest is invalid'
      : err.message;

    return res.status(status).json({
      ok: false,
      error: message,
    });
  }
}

app.get('/auth/callback', authCallback);
app.post('/auth/callback', authCallback);

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const returnUrl = req.body.return_url || '/dashboard';

  if (username !== 'user' || password !== 'manga2024') {
    return res.redirect(303, `/login?error=1&return_url=${encodeURIComponent(returnUrl)}`);
  }

  return res.redirect(303, `/auth/callback?return_url=${encodeURIComponent(returnUrl)}`);
});

app.get('/logout', (req, res) => {
  res.redirect(303, '/');
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard.html'));
});

app.get('/dashboard/chapter/:id', (req, res) => {
  res.redirect(303, `/dashboard?chapter=${encodeURIComponent(req.params.id)}`);
});

app.get('/api/chapter/:id', async (req, res) => {
  const id = String(req.params.id || '').padStart(3, '0');
  const minioEndpoint = process.env.MINIO_ENDPOINT || 'http://minio:9000';
  const bucket = process.env.MINIO_PUBLIC_BUCKET || 'manga-public';
  const chapterUrl = `${minioEndpoint}/${bucket}/ch-${id}.txt`;
  const response = await curlOnce(chapterUrl);

  if (response.transportError || response.statusCode >= 400) {
    return res.status(502).json({ ok: false, error: 'cannot fetch chapter' });
  }

  return res.json({ ok: true, chapter: req.params.id, content: response.body });
});

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'manga-datasync-gateway',
    mode: LAB_MODE,
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Manga DataSync Gateway listening on ${PORT} (${LAB_MODE})`);
});
