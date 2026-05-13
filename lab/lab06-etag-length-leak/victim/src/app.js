const {
  ETAG_HEADER_LIMIT,
  buildProbeResponse,
  wouldTripHeaderLimit,
} = require('./lab-model');

const COLLECTIONS = {
  'course-archive': {
    name: 'Course Archive',
    description: 'Reading references, draft notes, and saved class material.',
  },
  'lab-notes': {
    name: 'Lab Notes',
    description: 'Private annotations for upcoming reading sessions.',
  },
};

function parseCookies(header) {
  return Object.fromEntries(
    String(header || '')
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf('=');
        if (index === -1) {
          return [part, ''];
        }
        return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
      }),
  );
}

function makeSessionId() {
  return Math.random().toString(36).slice(2, 12);
}

function createSessionStore() {
  const sessions = new Map();
  return {
    get(req, res, mode) {
      const cookies = parseCookies(req.headers.cookie);
      let sid = cookies.lab06_sid;
      if (!sid || !sessions.has(sid)) {
        sid = makeSessionId();
        sessions.set(sid, {
          accountState: 'group-a',
          collections: {
            'course-archive': true,
            'lab-notes': true,
          },
          notes: ['Scholarship note: the course token contains alpha boundary training data.'],
        });
      }

      const sameSite = mode === 'secure' ? 'Strict' : 'Lax';
      res.setHeader('Set-Cookie', `lab06_sid=${encodeURIComponent(sid)}; Path=/; SameSite=${sameSite}; HttpOnly`);
      return sessions.get(sid);
    },
  };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLayout({ active = '', title, body }) {
  const items = [
    ['Dashboard', '/me/dashboard', 'dashboard'],
    ['Private Notes', '/me/notes', 'notes'],
    ['Collections', '/me/collections', 'collections'],
    ['Settings', '/settings', 'settings'],
  ];
  const nav = items
    .map(([label, href, key]) => `<a class="${active === key ? 'active' : ''}" href="${href}">${label}</a>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} - MangaVault</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <header class="topbar">
    <a class="brand" href="/me/dashboard">MangaVault</a>
    <nav>${nav}</nav>
    <form class="logout" action="/logout" method="post">
      <button type="submit">Logout</button>
    </form>
  </header>
  <main class="shell">${body}</main>
</body>
</html>`;
}

function renderDashboard(session) {
  const syncCard = session.accountState === 'group-a'
    ? '<article class="card"><h2>Priority Sync</h2><p>Your private reading queue is synced across trusted devices.</p></article>'
    : '';
  return renderLayout({
    active: 'dashboard',
    title: 'Dashboard',
    body: `<section class="hero">
      <p class="eyebrow">Welcome back, Alice</p>
      <h1>Your reading workspace</h1>
      <p>Track saved series, private notes, and collections from one quiet dashboard.</p>
    </section>
    <section class="grid">
      <article class="card"><h2>Saved manga</h2><p class="metric">12</p><p>Across your active reading lists.</p></article>
      <article class="card"><h2>Private notes</h2><p class="metric">${session.notes.length}</p><p>Only visible in your account.</p></article>
      <article class="card"><h2>Last synced</h2><p class="metric">2h</p><p>Recent changes are available locally.</p></article>
      ${syncCard}
    </section>`,
  });
}

function renderNotes(session) {
  const notes = session.notes
    .map((note) => `<li><strong>${escapeHtml(note.split(':')[0] || 'Private note')}</strong><p>${escapeHtml(note)}</p></li>`)
    .join('');
  return renderLayout({
    active: 'notes',
    title: 'Private Notes',
    body: `<section class="panel">
      <h1>Private Notes</h1>
      <form class="search" action="/me/notes/search" method="get">
        <label for="q">Search your private notes</label>
        <div class="inline">
          <input id="q" name="q" autocomplete="off" placeholder="Search notes">
          <button type="submit">Search</button>
        </div>
      </form>
      <form action="/notes" method="post">
        <label for="note">New private note</label>
        <textarea id="note" name="note" rows="4" placeholder="Add a private reading note"></textarea>
        <button type="submit">Save note</button>
      </form>
      <ul class="list">${notes}</ul>
    </section>`,
  });
}

function renderSearch(session, query) {
  const needle = String(query || '').trim().toLowerCase();
  const matches = needle
    ? session.notes.filter((note) => note.toLowerCase().includes(needle))
    : [];
  const result = matches.length
    ? `<ul class="list">${matches.map((note) => `<li><strong>${escapeHtml(note.split(':')[0] || 'Private note')}</strong><p>${escapeHtml(note)}</p></li>`).join('')}</ul>`
    : '<p class="empty">No notes found. Try a different keyword.</p>';

  return renderLayout({
    active: 'notes',
    title: 'Search Notes',
    body: `<section class="panel">
      <h1>Private Notes</h1>
      <form class="search" action="/me/notes/search" method="get">
        <label for="q">Search your private notes</label>
        <div class="inline">
          <input id="q" name="q" value="${escapeHtml(query)}" autocomplete="off">
          <button type="submit">Search</button>
        </div>
      </form>
      <h2>Results</h2>
      ${result}
    </section>`,
  });
}

function renderCollections(session) {
  const items = Object.keys(session.collections)
    .filter((slug) => session.collections[slug])
    .map((slug) => {
      const collection = COLLECTIONS[slug] || { name: slug, description: 'Saved private collection.' };
      return `<li><a href="/me/collections/${encodeURIComponent(slug)}">${escapeHtml(collection.name)}</a><p>${escapeHtml(collection.description)}</p></li>`;
    })
    .join('');
  return renderLayout({
    active: 'collections',
    title: 'Collections',
    body: `<section class="panel">
      <h1>Collections</h1>
      <form class="search" action="/me/collections" method="get">
        <label for="slug">Open a collection by slug</label>
        <div class="inline">
          <input id="slug" name="slug" autocomplete="off" placeholder="collection-slug">
          <button type="submit">Open</button>
        </div>
      </form>
      <h2>Recent collections</h2>
      <ul class="list">${items}</ul>
    </section>`,
  });
}

function renderCollection(session, slug) {
  const exists = Boolean(session.collections[slug]);
  const collection = COLLECTIONS[slug] || { name: 'Unavailable collection', description: 'This collection is not available.' };
  const body = exists
    ? `<h1>${escapeHtml(collection.name)}</h1><p>${escapeHtml(collection.description)}</p><ul class="list"><li>Reading backlog</li><li>Scholarship drafts</li><li>Hidden favorites</li></ul>`
    : '<h1>Collection unavailable</h1><p>The collection could not be opened from this account.</p>';
  return renderLayout({
    active: 'collections',
    title: exists ? collection.name : 'Collection Unavailable',
    body: `<section class="panel">${body}</section>`,
  });
}

function renderSettings() {
  return renderLayout({
    active: 'settings',
    title: 'Settings',
    body: `<section class="panel">
      <h1>Settings</h1>
      <dl class="settings">
        <div><dt>Profile</dt><dd>Alice Reader</dd></div>
        <div><dt>Notifications</dt><dd>Weekly digest enabled</dd></div>
        <div><dt>Session</dt><dd>Local training account</dd></div>
      </dl>
    </section>`,
  });
}

function bucketContentLength(body) {
  const length = Buffer.byteLength(body || '', 'utf8');
  if (length < 2048) {
    return 'small';
  }
  if (length < 8192) {
    return 'medium';
  }
  return 'large';
}

function setPrivateMetadata({ mode, req, res, probe, body, status = 200 }) {
  if (mode === 'secure') {
    res.removeHeader('ETag');
    res.setHeader('Cache-Control', 'no-store');
    return status;
  }

  res.setHeader('Cache-Control', probe.cacheControl);
  res.setHeader('ETag', probe.etag);
  if (req.get('If-None-Match') === probe.etag) {
    res.status(304).end();
    return 304;
  }
  res.setHeader('Content-Length', Buffer.byteLength(body, 'utf8'));
  return status;
}

function createObserverState() {
  return {
    recentSearch: null,
  };
}

function renderObserver(trace) {
  const rows = trace
    ? [
      ['Recent path', trace.path],
      ['Response status', trace.status],
      ['ETag present', trace.etagPresent ? 'yes' : 'no'],
      ['Cache policy', trace.cacheControl],
      ['If-None-Match present', trace.ifNoneMatchPresent ? 'yes' : 'no'],
      ['Content length bucket', trace.contentLengthBucket],
    ]
    : [['Recent path', 'No private note search has been observed yet.']];
  const table = rows
    .map(([key, value]) => `<tr><th>${escapeHtml(key)}</th><td>${escapeHtml(value)}</td></tr>`)
    .join('');
  return renderLayout({
    title: 'Warm-up Observer',
    body: `<section class="panel observer">
      <h1>Warm-up Observer</h1>
      <p>This view is for CP1 HTTP metadata warm-up only. Use attacker-origin evidence for final proof.</p>
      <table>${table}</table>
    </section>`,
  });
}

function createApp({ mode = 'insecure', challengeMode = process.env.LAB_CHALLENGE_MODE === '1' } = {}) {
  const express = require('express');
  const app = express();
  const store = createSessionStore();
  const observer = createObserverState();

  app.disable('x-powered-by');
  app.set('etag', false);
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  app.get('/health', (req, res) => {
    res.json({ ok: true, lab: 'lab06-etag-length-leak' });
  });

  app.get('/', (req, res) => {
    res.redirect(302, '/me/dashboard');
  });

  app.use(express.static(`${__dirname}/../public`, {
    etag: false,
    lastModified: false,
    setHeaders(res) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    },
  }));

  app.post('/notes', (req, res) => {
    const session = store.get(req, res, mode);
    const note = String(req.body.note || '').trim().slice(0, 160);
    if (mode === 'secure' && req.get('Sec-Fetch-Site') === 'cross-site') {
      res.status(403).json({ ok: false, error: 'cross-site note write blocked in secure mode' });
      return;
    }
    if (note) {
      session.notes.push(note);
    }
    res.redirect(303, '/me/notes');
  });

  app.get('/me/dashboard', (req, res) => {
    const session = store.get(req, res, mode);
    const body = renderDashboard(session);
    const probe = buildProbeResponse({ session, surface: 'account', value: session.accountState, mode });
    const status = setPrivateMetadata({ mode, req, res, probe, body });
    if (status !== 304) {
      res.status(status).type('html').send(body);
    }
  });

  app.get('/me/notes', (req, res) => {
    const session = store.get(req, res, mode);
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(renderNotes(session));
  });

  app.get('/me/notes/search', (req, res) => {
    const session = store.get(req, res, mode);
    const query = String(req.query.q || req.query.query || '').trim().slice(0, 80);
    const body = renderSearch(session, query);
    const probe = buildProbeResponse({ session, surface: 'search', value: query, mode });
    const status = setPrivateMetadata({ mode, req, res, probe, body });

    observer.recentSearch = {
      cacheControl: res.getHeader('Cache-Control') || '',
      contentLengthBucket: bucketContentLength(body),
      etagPresent: Boolean(res.getHeader('ETag')),
      ifNoneMatchPresent: Boolean(req.get('If-None-Match')),
      path: `/me/notes/search?q=${encodeURIComponent(query)}`,
      status,
    };

    if (status !== 304) {
      res.status(status).type('html').send(body);
    }
  });

  app.get('/me/collections', (req, res) => {
    const session = store.get(req, res, mode);
    const slug = String(req.query.slug || '').trim().toLowerCase();
    if (slug) {
      res.redirect(302, `/me/collections/${encodeURIComponent(slug)}`);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(renderCollections(session));
  });

  app.get('/me/collections/:slug', (req, res) => {
    const session = store.get(req, res, mode);
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const body = renderCollection(session, slug);
    const probe = buildProbeResponse({ session, surface: 'resource', value: slug, mode });
    const status = setPrivateMetadata({ mode, req, res, probe, body });
    if (status !== 304) {
      res.status(status).type('html').send(body);
    }
  });

  app.get('/settings', (req, res) => {
    store.get(req, res, mode);
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(renderSettings());
  });

  app.post('/logout', (req, res) => {
    res.setHeader('Set-Cookie', 'lab06_sid=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly');
    res.redirect(303, '/me/dashboard');
  });

  app.get('/private/probe.js', (req, res) => {
    const session = store.get(req, res, mode);
    const surface = String(req.query.surface || 'search');
    const value = String(req.query.value || req.query.query || req.query.q || req.query.id || req.query.state || '');
    const probe = buildProbeResponse({ session, surface, value, mode });
    const ifNoneMatch = req.get('If-None-Match');

    res.setHeader('Content-Type', probe.contentType);
    res.setHeader('Cache-Control', probe.cacheControl);

    if (mode === 'secure') {
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Vary', 'Sec-Fetch-Site');
      res.removeHeader('ETag');
      res.status(200).send(probe.body);
      return;
    }

    res.setHeader('ETag', probe.etag);
    if (req.query.guard === 'etag-length' && wouldTripHeaderLimit(ifNoneMatch)) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(431).type('text/plain').send(`If-None-Match length reached lab limit ${ETAG_HEADER_LIMIT}`);
      return;
    }
    if (ifNoneMatch === probe.etag) {
      res.status(304).end();
      return;
    }
    res.status(200).send(probe.body);
  });

  app.get('/observer/cache-trace', (req, res) => {
    if (challengeMode) {
      res.status(404).type('text/plain').send('Not found');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(renderObserver(observer.recentSearch));
  });

  return app;
}

module.exports = {
  createApp,
};
