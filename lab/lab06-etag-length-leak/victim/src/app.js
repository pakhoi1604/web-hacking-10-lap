const {
  CP1_HIT_QUERY,
  CP2_PREFIX,
  TRAINING_FLAG,
  buildPrivateMetadata,
  isFlagPrefix,
  normalizeQuery,
  normalizeView,
  searchNotes,
} = require('./lab-model');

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

function createSeedNotes() {
  return [
    {
      body: [
        'Release planning for the spring manga shelf is ready for review.',
        'The translation circle finalized chapter-order notes, redraw reminders, proofing checkpoints, and upload timing for the next private reading group.',
        'Detailed view keeps collection tags, quote context, continuity notes, editor reminders, and reading-room annotations together so the release coordinator can compare everything on one page before the weekly digest is sent.',
      ].join(' '),
      collection: 'Spring Reading Room',
      detail: [
        'Coordinator context: chapter six has a late redraw note, chapter seven needs the glossary term reviewed against the previous volume, and the release checklist keeps backup upload timing beside the translation reminders.',
        'Reviewer context: the detailed card intentionally keeps discussion history, release timing, continuity checks, typography reminders, and saved reader feedback together because coordinators usually compare all of those fields before approving a private reading-room update.',
        'Match context: this note is the normal place where MangaVault shows nearby text, collection metadata, tags, and editorial annotations so a search result can be understood without opening a separate editor view.',
        'Reading-room context: the spring shelf has one translation pass, one proofing pass, one continuity pass, and a final upload review. Detailed mode keeps those notes visible for the private workspace owner.',
        'Operations context: release planning also tracks digest copy, upload windows, announcement timing, and reviewer availability so the result card is intentionally richer than the compact scan view.',
        'Private workspace context: coordinators keep translator availability, late redraw status, chapter-title alternatives, room digest copy, and upload fallback notes in the same detailed result because these fields are reviewed together during release preparation.',
        'Continuity context: the detailed card keeps previous-volume references, naming decisions, honorific notes, editor follow-ups, and final-reader reminders visible so the release checklist remains understandable when it is reopened later.',
        'Checklist context: final release review keeps a short sign-off trail beside the search result.',
      ],
      hidden: false,
      id: 'release-plan',
      summary: 'Release checklist for the spring reading room, including translation, proofing, and upload coordination.',
      tags: ['release', 'translation', 'proofing', 'schedule'],
      title: 'Spring Release Planning Notes',
      updated: '2026-05-28',
    },
    {
      body: [
        'Panel flow review for volume five focuses on quiet scene transitions, glossary consistency, and keeping translator notes close to the pages they explain.',
        'Compact view is enough for quick scans, while detailed view adds the private context reviewers expect during planning.',
      ].join(' '),
      collection: 'Editor Desk',
      detail: [
        'Reviewer context: keep the glossary tab open beside the panel notes when comparing translated sound effects, narration boxes, and redraw comments.',
        'Layout context: detailed view preserves the surrounding editorial notes because reviewers often need to compare the same phrase across multiple pages.',
      ],
      hidden: false,
      id: 'panel-flow',
      summary: 'Reviewer notes for panel flow, glossary consistency, and private translation context.',
      tags: ['review', 'glossary', 'layout'],
      title: 'Panel Flow Review',
      updated: '2026-05-21',
    },
    {
      body: `Archived coordinator marker ${TRAINING_FLAG} for local browser-side measurement training.`,
      collection: 'Archived Coordinator Notes',
      detail: [
        'Archived context: this private result uses the same detailed card structure as ordinary MangaVault notes, with collection metadata, reviewer annotations, and saved coordinator reminders.',
        'Coordinator context: the archived card keeps surrounding workflow details visible so the page shape matches a normal detailed result without exposing archived marker text in the result body.',
        'Review context: detailed mode keeps private collection notes, update dates, reading-room annotations, and saved reviewer comments together for the account owner.',
        'Workspace context: this result belongs to the local training account and is treated like other private note matches in the search page.',
        'Display context: compact view is short, while detailed view shows the richer card a reader would expect for private note search.',
        'Archive context: coordinators often keep older review notes, collection names, saved annotations, and local reading-room reminders in detailed cards so a matching result still has useful surrounding context.',
        'Review archive context: the card keeps workflow metadata, saved note status, update history, and reading-room annotations together for comparison with ordinary private note results.',
        'Detailed result context: MangaVault shows enough surrounding private note information for the account owner to understand why the search result appeared without opening another page.',
        'Coordinator archive context: saved cards include collection notes, reminder status, reviewer assignment, and reading-room references so archived search results remain useful in detailed view.',
        'Local workspace context: archived matches use the same rich result layout as regular notes, including natural metadata and surrounding annotations.',
      ],
      hidden: true,
      id: 'coordinator-marker',
      summary: 'Archived coordinator marker used by the local training account.',
      tags: ['archive', 'coordinator'],
      title: 'Archived Coordinator Marker',
      updated: '2026-05-30',
    },
  ];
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
          notes: createSeedNotes(),
          profile: {
            displayName: 'Alice Reader',
            plan: 'Private reading workspace',
          },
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
    ['Private Notes', '/me/notes', 'notes'],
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
    <a class="brand" href="/me/notes">MangaVault</a>
    <nav>${nav}</nav>
    <form class="logout" action="/logout" method="post">
      <button type="submit">Logout</button>
    </form>
  </header>
  <main class="shell">${body}</main>
</body>
</html>`;
}

function searchPath(query, view) {
  return `/me/notes/search?q=${encodeURIComponent(query)}&view=${encodeURIComponent(view)}`;
}

function renderSearchForm({ query = '', view = 'compact' } = {}) {
  const activeView = normalizeView(view);
  const viewLinks = ['compact', 'detailed']
    .map((candidate) => {
      const label = candidate === 'compact' ? 'Compact' : 'Detailed';
      return `<a class="${activeView === candidate ? 'active' : ''}" href="${searchPath(query, candidate)}">${label}</a>`;
    })
    .join('');

  return `<form class="search-form" action="/me/notes/search" method="get">
    <label for="q">Search private notes</label>
    <div class="search-row">
      <input id="q" name="q" value="${escapeHtml(query)}" autocomplete="off">
      <input type="hidden" name="view" value="${escapeHtml(activeView)}">
      <button type="submit">Search</button>
    </div>
    <nav class="tabs" aria-label="Search view mode">${viewLinks}</nav>
  </form>`;
}

function publicNotes(notes) {
  return notes.filter((note) => !note.hidden);
}

function renderNotesHome(session) {
  const items = publicNotes(session.notes)
    .map((note) => `<li>
      <strong>${escapeHtml(note.title)}</strong>
      <p>${escapeHtml(note.summary)}</p>
      <small>${escapeHtml(note.collection)} · Updated ${escapeHtml(note.updated)}</small>
    </li>`)
    .join('');

  return renderLayout({
    active: 'notes',
    title: 'Private Notes',
    body: `<section class="panel">
      <h1>Private Notes</h1>
      <p class="lede">Search your reading notes, release planning cards, and review context from one private workspace.</p>
      ${renderSearchForm({ query: CP1_HIT_QUERY, view: 'detailed' })}
      <h2>Recent notes</h2>
      <ul class="list">${items}</ul>
    </section>`,
  });
}

function highlightContext(text, query) {
  const source = String(text || '');
  const term = normalizeQuery(query);
  if (!term) {
    return escapeHtml(source.slice(0, 220));
  }

  const haystack = isFlagPrefix(term) ? source : source.toLowerCase();
  const needle = isFlagPrefix(term) ? term : term.toLowerCase();
  const index = haystack.indexOf(needle);
  if (index === -1) {
    return escapeHtml(source.slice(0, 220));
  }

  const start = Math.max(0, index - 90);
  const end = Math.min(source.length, index + term.length + 180);
  const before = escapeHtml(source.slice(start, index));
  const match = escapeHtml(source.slice(index, index + term.length));
  const after = escapeHtml(source.slice(index + term.length, end));
  return `${start > 0 ? '...' : ''}${before}<mark>${match}</mark>${after}${end < source.length ? '...' : ''}`;
}

function renderCompactResults(notes) {
  return notes
    .map((note) => `<li>
      <strong>${escapeHtml(note.title)}</strong>
      <p>${escapeHtml(note.collection)} · Updated ${escapeHtml(note.updated)}</p>
    </li>`)
    .join('');
}

function renderDetailedResults(notes, query) {
  return notes
    .map((note) => {
      const context = note.hidden
        ? 'Archived coordinator note matched this private search. Detailed view shows collection context and reviewer metadata, while archived marker text stays inside the saved note.'
        : highlightContext(note.body, query);
      const details = (note.detail || [])
        .map((item) => `<p class="note-detail">${escapeHtml(item)}</p>`)
        .join('');
      return `<li class="note-card">
      <div class="note-meta">
        <span>${escapeHtml(note.collection)}</span>
        <span>Updated ${escapeHtml(note.updated)}</span>
      </div>
      <strong>${escapeHtml(note.title)}</strong>
      <p>${escapeHtml(note.summary)}</p>
      <p class="match-context">${context}</p>
      ${details}
      <p class="note-tags">${note.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('')}</p>
      <p class="annotation">Detailed view keeps the surrounding reading context with the result so coordinators can compare translation notes, release timing, reviewer comments, and continuity reminders without opening a separate workspace panel.</p>
    </li>`;
    })
    .join('');
}

function renderEmptyState(query, view) {
  return `<section class="empty-state">
    <h2>No private notes matched</h2>
    <p>No saved note matched "${escapeHtml(query)}" in ${escapeHtml(view)} view.</p>
    <a href="/me/notes">Back to notes</a>
  </section>`;
}

function renderSearchResults(session, query, view) {
  const activeView = normalizeView(view);
  const normalizedQuery = normalizeQuery(query);
  const results = searchNotes(session.notes, normalizedQuery);
  const resultBody = results.length > 0
    ? `<ul class="list results-list">${activeView === 'detailed' ? renderDetailedResults(results, normalizedQuery) : renderCompactResults(results)}</ul>`
    : renderEmptyState(normalizedQuery, activeView);

  return renderLayout({
    active: 'notes',
    title: 'Search Private Notes',
    body: `<section class="panel">
      <h1>Search Private Notes</h1>
      ${renderSearchForm({ query: normalizedQuery, view: activeView })}
      <p class="result-count">${results.length} result${results.length === 1 ? '' : 's'} for "${escapeHtml(normalizedQuery)}"</p>
      ${resultBody}
    </section>`,
  });
}

function renderSettings(session) {
  return renderLayout({
    active: 'settings',
    title: 'Settings',
    body: `<section class="panel">
      <h1>Settings</h1>
      <dl class="settings">
        <div><dt>Profile</dt><dd>${escapeHtml(session.profile.displayName)}</dd></div>
        <div><dt>Workspace</dt><dd>${escapeHtml(session.profile.plan)}</dd></div>
        <div><dt>Session</dt><dd>Local training account</dd></div>
      </dl>
    </section>`,
  });
}

function applyPrivateMetadata({ mode, req, res, body }) {
  const metadata = buildPrivateMetadata({ body, mode });
  if (mode === 'secure') {
    res.removeHeader('ETag');
    res.setHeader('Cache-Control', metadata.cacheControl);
    res.setHeader('Content-Length', metadata.bodyLength);
    return { ended: false, status: 200 };
  }

  const ifNoneMatch = req.get('If-None-Match');
  res.setHeader('Cache-Control', metadata.cacheControl);
  res.setHeader('ETag', metadata.etag);
  if (ifNoneMatch === metadata.etag) {
    res.status(304).end();
    return { ended: true, status: 304 };
  }
  res.setHeader('Content-Length', metadata.bodyLength);
  return { ended: false, status: 200 };
}

function sendPrivateHtml({ mode, req, res, body }) {
  const metadataResult = applyPrivateMetadata({ mode, req, res, body });
  if (!metadataResult.ended) {
    res.status(metadataResult.status).type('html').send(body);
  }
}

function createApp({ mode = 'insecure' } = {}) {
  const express = require('express');
  const app = express();
  const store = createSessionStore();

  app.disable('x-powered-by');
  app.set('etag', false);

  app.get('/health', (req, res) => {
    res.json({ ok: true, lab: 'lab06-etag-length-leak' });
  });

  app.get('/', (req, res) => {
    res.redirect(302, '/me/notes');
  });

  app.use(express.static(`${__dirname}/../public`, {
    etag: false,
    lastModified: false,
    setHeaders(res) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    },
  }));

  app.get('/me/notes', (req, res) => {
    const session = store.get(req, res, mode);
    const body = renderNotesHome(session);
    sendPrivateHtml({ mode, req, res, body });
  });

  app.get('/me/notes/search', (req, res) => {
    const session = store.get(req, res, mode);
    const query = normalizeQuery(req.query.q);
    const view = normalizeView(req.query.view);
    const body = renderSearchResults(session, query, view);
    sendPrivateHtml({ mode, req, res, body });
  });

  app.get('/settings', (req, res) => {
    const session = store.get(req, res, mode);
    res.setHeader('Cache-Control', 'no-store');
    res.type('html').send(renderSettings(session));
  });

  app.post('/logout', (req, res) => {
    res.setHeader('Set-Cookie', 'lab06_sid=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly');
    res.redirect(303, '/me/notes');
  });

  return app;
}

module.exports = {
  createApp,
  createSeedNotes,
  renderSearchResults,
};
