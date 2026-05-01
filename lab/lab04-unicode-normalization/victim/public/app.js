const authView = document.querySelector('#authView');
const dashboardView = document.querySelector('#dashboardView');
const message = document.querySelector('#message');
const sessionStatus = document.querySelector('#sessionStatus');
const modeStatus = document.querySelector('#modeStatus');
const docsResult = document.querySelector('#docsResult');

let activeSession = null;

async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
  });
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

function formBody(form) {
  return new URLSearchParams(new FormData(form));
}

function setMessage(text, type = '') {
  message.textContent = text;
  message.className = `message ${type}`.trim();
}

function renderJson(target, value) {
  target.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

function renderMode(mode) {
  modeStatus.textContent = `Mode: ${mode || 'unknown'}`;
  modeStatus.classList.toggle('secure', mode === 'secure');
  modeStatus.classList.toggle('insecure', mode === 'insecure');
}

function renderSession(session) {
  activeSession = session || null;
  const signedIn = Boolean(activeSession && activeSession.account);
  authView.classList.toggle('is-hidden', signedIn);
  dashboardView.classList.toggle('is-hidden', !signedIn);
  sessionStatus.classList.toggle('signed-in', signedIn);

  if (!signedIn) {
    sessionStatus.textContent = 'Signed out';
    return;
  }

  const account = activeSession.account;
  sessionStatus.textContent = `Signed in: ${account.username}`;
  document.querySelector('#studentName').textContent = account.displayName || account.username;
  document.querySelector('#studentRole').textContent = account.role;
  document.querySelector('#profileUsername').textContent = account.username;
  document.querySelector('#profileCanonical').textContent = account.canonicalUsername;
  document.querySelector('#profileDisplayName').textContent = account.displayName;
}

async function refreshHealth() {
  const result = await request('/health');
  renderMode(result.body && result.body.mode);
}

async function refreshSession() {
  const result = await request('/api/session');
  if (result.status === 200 && result.body.session) {
    renderSession(result.body.session);
  } else {
    renderSession(null);
  }
}

async function loadProfile() {
  if (!activeSession) return;
  const username = encodeURIComponent(activeSession.account.username);
  const result = await request(`/api/profile/${username}`);
  if (result.status === 200 && result.body.account) {
    renderSession({ ...activeSession, account: result.body.account });
    setMessage('Profile refreshed.', 'success');
  } else {
    setMessage(result.body.error || 'Profile request failed.', 'error');
  }
}

function docsPathFromInput(value) {
  const text = String(value || '').trim();
  if (!text) return '/docs/intro';
  if (text.startsWith('/docs/')) return text;
  return `/docs/${text}`;
}

document.querySelector('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const result = await request('/api/login', {
    method: 'POST',
    body: formBody(event.currentTarget),
  });

  if (result.status === 200 && result.body.session) {
    renderSession(result.body.session);
    setMessage('Signed in.', 'success');
    await loadProfile();
  } else {
    setMessage(result.body.error || 'Login failed.', 'error');
  }
});

document.querySelector('#registerForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const result = await request('/api/register', {
    method: 'POST',
    body: formBody(event.currentTarget),
  });

  if (result.status === 201 || result.body.ok) {
    document.querySelector('#loginUsername').value = document.querySelector('#registerUsername').value;
    document.querySelector('#loginPassword').value = document.querySelector('#registerPassword').value;
    setMessage('Account created. Sign in with the new account.', 'success');
  } else {
    setMessage(result.body.error || 'Registration failed.', 'error');
  }
});

document.querySelector('#logoutBtn').addEventListener('click', async () => {
  await request('/api/logout', { method: 'POST' });
  renderSession(null);
  setMessage('Signed out.', 'success');
});

document.querySelector('#refreshProfileBtn').addEventListener('click', loadProfile);

document.querySelector('#docsForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const path = docsPathFromInput(document.querySelector('#docsSlug').value);
  const result = await request(path);
  renderJson(docsResult, result.body);
});

refreshHealth();
refreshSession();
