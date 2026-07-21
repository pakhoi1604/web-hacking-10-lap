function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function dashboardHtml(portal) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>${escapeHtml(portal.title)}</title>
    <link rel="stylesheet" href="/assets/dashboard.css">
  </head>
  <body>
    <main>
      <header>
        <p class="eyebrow">Lab08 Training Dashboard</p>
        <h1>${escapeHtml(portal.title)}</h1>
        <p>${escapeHtml(portal.summary)}</p>
      </header>
      <div class="grid">
        <section>
          <h2>Session</h2>
          <p>The browser completed the navigation flow and arrived at this portal.</p>
          <span class="status">${escapeHtml(portal.badge)}</span>
        </section>
        <section>
          <h2>Workspace</h2>
          <p>${escapeHtml(portal.primary)}</p>
          <span class="status">Recorded</span>
        </section>
        <section>
          <h2>Security Notes</h2>
          <p>${escapeHtml(portal.secondary)}</p>
          <span class="status">Tracked</span>
        </section>
      </div>
    </main>
  </body>
</html>
`;
}

module.exports = {
  dashboardHtml
};
