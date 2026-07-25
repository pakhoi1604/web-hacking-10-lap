const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const {
  analyzeText,
  canonicalRouteSlug,
  escapeHtml,
  insecureRouteSlug,
  validateIdentifierSecure,
} = require('../victim/src/security');
const { createStore } = require('../victim/src/store');
const {
  canonicalRouteSlug: defenseCanonicalRouteSlug,
} = require('../defense/src/security');
const { createStore: createDefenseStore } = require('../defense/src/store');

function register(store, username, password = 'pw', displayName = username) {
  return store.register({ username, password, displayName });
}

function publicFile(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'victim', 'public', name), 'utf8');
}

test('U-ID-001 secure mode detects NFC/NFD canonical username collisions', () => {
  const insecure = createStore('insecure');
  const secure = createStore('secure');

  assert.equal(register(insecure, 'caf\u00e9').ok, true);
  assert.equal(register(insecure, 'cafe\u0301').ok, true);

  assert.equal(register(secure, 'caf\u00e9').ok, true);
  const duplicate = register(secure, 'cafe\u0301');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.status, 409);
});

test('U-ID-002 secure mode applies compatibility normalization before uniqueness', () => {
  const insecure = createStore('insecure');
  const secure = createStore('secure');

  assert.equal(register(insecure, 'K').ok, true);
  assert.equal(register(insecure, '\u212a').ok, true);

  assert.equal(register(secure, 'K').ok, true);
  const duplicate = register(secure, '\u212a');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.status, 400);
});

test('U-ID-003 secure mode rejects mixed-script sensitive identifiers', () => {
  const result = validateIdentifierSecure('p\u0430ypal');
  assert.equal(result.ok, false);
  assert.match(result.error, /mixed-script/);
});

test('U-ID-004 secure mode rejects known confusable-sensitive identifiers', () => {
  const result = validateIdentifierSecure('\u0430');
  assert.equal(result.ok, false);
  assert.match(result.error, /confusable/);
});

test('U-ID-005 secure mode rejects identifiers made only of combining marks', () => {
  const insecure = createStore('insecure');
  const secure = createStore('secure');

  assert.equal(register(insecure, '\u0301\u0300').ok, true);
  const result = register(secure, '\u0301\u0300');
  assert.equal(result.ok, false);
  assert.match(result.error, /visible base/);
});

test('U-URL-001 secure mode rejects fullwidth slash route-policy mismatch', () => {
  const rawSegment = '%EF%BC%8Fadmin';
  const insecure = insecureRouteSlug(rawSegment);
  const secure = canonicalRouteSlug(rawSegment);

  assert.equal(insecure.ok, true);
  assert.equal(insecure.canonical, '/admin');
  assert.equal(secure.ok, false);
  assert.match(secure.error, /escapes/);
});

test('U-URL-002 secure mode rejects malformed percent encoding', () => {
  const result = canonicalRouteSlug('%E0%A4%A');
  assert.equal(result.ok, false);
  assert.match(result.error, /malformed|invalid/);
});

test('U-URL-003 secure mode rejects double-encoded path controls', () => {
  const result = canonicalRouteSlug('%252fadmin');
  assert.equal(result.ok, false);
  assert.match(result.error, /double-encoded/);
});

test('U-URL-004 secure mode rejects encoded slash and dot boundary escapes', () => {
  const slash = canonicalRouteSlug('%2Fadmin');
  const dots = canonicalRouteSlug('%2e%2e');

  assert.equal(slash.ok, false);
  assert.equal(dots.ok, false);
  assert.match(slash.error, /escapes/);
  assert.match(dots.error, /escapes/);
});

test('U-URL-005 secure route allowlist applies to canonical compatibility text', () => {
  const result = canonicalRouteSlug('%EF%BD%81%EF%BD%84%EF%BD%8D%EF%BD%89%EF%BD%8E');
  assert.equal(result.ok, true);
  assert.equal(result.canonical, 'admin');
});

test('U-URL-006 secure route allows legitimate non-ASCII docs slugs inside boundary', () => {
  const accentSlug = canonicalRouteSlug('caf%C3%A9');
  const greekSlug = canonicalRouteSlug('%CE%B4%CE%BF%CE%BA%CE%B9%CE%BC%CE%B7');

  assert.equal(accentSlug.ok, true);
  assert.equal(accentSlug.canonical, 'caf\u00e9');
  assert.equal(greekSlug.ok, true);
  assert.equal(greekSlug.canonical, '\u03b4\u03bf\u03ba\u03b9\u03bc\u03b7');
});

test('U-SCENARIO-001 student portal admin review flag route is reachable only through insecure canonical mismatch', () => {
  const rawSegment = '%EF%BC%8Fadmin/scholarship-review';
  const insecure = insecureRouteSlug(rawSegment);
  const secure = canonicalRouteSlug(rawSegment);

  assert.equal(insecure.ok, true);
  assert.equal(insecure.canonical, '/admin/scholarship-review');
  assert.equal(secure.ok, false);
  assert.match(secure.error, /escapes/);
});

test('U-AUTH-001 insecure login can bind to a different raw account after canonical mismatch', () => {
  const insecure = createStore('insecure');
  const secure = createStore('secure');

  assert.equal(register(insecure, 'caf\u00e9', 'first').ok, true);
  assert.equal(register(insecure, 'cafe\u0301', 'second').ok, true);
  const login = insecure.login({ username: 'caf\u00e9', password: 'second' });
  assert.equal(login.ok, true);
  assert.equal(login.account.username, 'cafe\u0301');

  assert.equal(register(secure, 'caf\u00e9', 'first').ok, true);
  assert.equal(register(secure, 'cafe\u0301', 'second').ok, false);
});

test('U-ACL-001 insecure profile ACL can approve raw identity then return canonical duplicate', () => {
  const insecure = createStore('insecure');
  const secure = createStore('secure');

  assert.equal(register(insecure, 'caf\u00e9', 'first').ok, true);
  const firstSession = insecure.login({ username: 'caf\u00e9', password: 'first' });
  assert.equal(firstSession.ok, true);
  assert.equal(register(insecure, 'cafe\u0301', 'second').ok, true);

  const insecureProfile = insecure.profileForSession(firstSession.account, 'caf\u00e9');
  assert.equal(insecureProfile.ok, true);
  assert.equal(insecureProfile.acl.checked, 'raw username before canonical profile lookup');
  assert.equal(insecureProfile.acl.requestedUsername, 'caf\u00e9');
  assert.equal(insecureProfile.acl.returnedUsername, 'cafe\u0301');
  assert.equal(insecureProfile.acl.bypassedCanonicalProfile, true);

  assert.equal(register(secure, 'caf\u00e9', 'first').ok, true);
  const secureSession = secure.login({ username: 'caf\u00e9', password: 'first' });
  assert.equal(secureSession.ok, true);
  assert.equal(register(secure, 'cafe\u0301', 'second').ok, false);

  const secureProfile = secure.profileForSession(secureSession.account, 'caf\u00e9');
  assert.equal(secureProfile.ok, true);
  assert.equal(secureProfile.acl.checked, 'canonical username before profile lookup');
  assert.equal(secureProfile.acl.returnedUsername, 'caf\u00e9');
  assert.equal(secureProfile.acl.bypassedCanonicalProfile, false);
});

test('U-AUTH-002 password handling stays field-specific and is not username-normalized', () => {
  const secure = createStore('secure');
  assert.equal(register(secure, 'unicodepass', '\u212a').ok, true);
  assert.equal(secure.login({ username: 'unicodepass', password: 'K' }).ok, false);
  assert.equal(secure.login({ username: 'unicodepass', password: '\u212a' }).ok, true);
});

test('U-DEF-001 defense store rejects canonical username collisions', () => {
  const defense = createDefenseStore();

  assert.equal(register(defense, 'caf\u00e9', 'first').ok, true);
  const duplicate = register(defense, 'cafe\u0301', 'second');

  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.error, /canonical username already exists/);
});

test('U-DEF-002 defense profile lookup stays bound to the session canonical identity', () => {
  const defense = createDefenseStore();

  assert.equal(register(defense, 'caf\u00e9', 'first').ok, true);
  const session = defense.login({ username: 'cafe\u0301', password: 'first' });
  assert.equal(session.ok, true);

  const profile = defense.profileForSession(session.account, 'cafe\u0301');
  assert.equal(profile.ok, true);
  assert.equal(profile.account.username, 'caf\u00e9');
  assert.equal(profile.acl.checked, 'canonical username before profile lookup');
  assert.equal(profile.acl.requestedCanonicalUsername, profile.acl.returnedCanonicalUsername);
  assert.equal(profile.acl.bypassedCanonicalProfile, false);
});

test('U-DEF-003 defense keeps password comparison raw', () => {
  const defense = createDefenseStore();

  assert.equal(register(defense, 'unicodepass', '\u212a-pass').ok, true);
  assert.equal(defense.login({ username: 'unicodepass', password: 'K-pass' }).ok, false);
  assert.equal(defense.login({ username: 'unicodepass', password: '\u212a-pass' }).ok, true);
});

test('U-DEF-004 defense route canonicalization rejects boundary bypasses and allows safe slugs', () => {
  const fullwidthSlash = defenseCanonicalRouteSlug('%EF%BC%8Fadmin/scholarship-review');
  const doubleEncodedSlash = defenseCanonicalRouteSlug('%252fadmin');
  const accentSlug = defenseCanonicalRouteSlug('caf%C3%A9');

  assert.equal(fullwidthSlash.ok, false);
  assert.match(fullwidthSlash.error, /escapes/);
  assert.equal(doubleEncodedSlash.ok, false);
  assert.match(doubleEncodedSlash.error, /double-encoded/);
  assert.equal(accentSlug.ok, true);
  assert.equal(accentSlug.canonical, 'caf\u00e9');
});

test('U-AUTH-003 display names can be broader than account identity keys', () => {
  const secure = createStore('secure');
  const result = register(secure, 'maria', 'pw', 'Mar\u00eda Cafe');
  assert.equal(result.ok, true);
  assert.equal(result.account.username, 'maria');
  assert.equal(result.account.displayName, 'Mar\u00eda Cafe');
});

test('U-DIAG-001 diagnostics escape raw HTML-significant input', () => {
  assert.equal(escapeHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  const diagnostic = analyzeText('<script>');
  assert.equal(diagnostic.escapedRaw, '&lt;script&gt;');
});

test('U-DIAG-002 diagnostics cap long combining-mark sequences', () => {
  const diagnostic = analyzeText(`a${'\u0301'.repeat(80)}`);
  assert.equal(diagnostic.totalCodePoints, 81);
  assert.equal(diagnostic.codePoints.length, 48);
  assert.equal(diagnostic.codePointsTruncated, true);
});

test('U-DIAG-003 diagnostics expose code points and normalized forms', () => {
  const diagnostic = analyzeText('cafe\u0301');
  assert.deepEqual(diagnostic.codePoints.slice(0, 5), ['U+0063', 'U+0061', 'U+0066', 'U+0065', 'U+0301']);
  assert.equal(diagnostic.forms.NFC, 'caf\u00e9');
});

test('U-DIAG-004 secure policy accepts legitimate non-ASCII Latin identifiers', () => {
  const secure = createStore('secure');
  const result = register(secure, 'caf\u00e9');
  assert.equal(result.ok, true);
  assert.equal(result.account.canonicalUsername, 'caf\u00e9');
});

test('U-DIAG-005 secure policy accepts legitimate single-script non-Latin identifiers', () => {
  const secure = createStore('secure');
  const greek = register(secure, '\u03b4\u03bf\u03ba\u03b9\u03bc\u03b7', 'pw', 'Greek learner');
  const cyrillic = register(secure, '\u043f\u0440\u0438\u043c\u0435\u0440', 'pw', 'Cyrillic learner');

  assert.equal(greek.ok, true);
  assert.equal(greek.account.canonicalUsername, '\u03b4\u03bf\u03ba\u03b9\u03bc\u03b7');
  assert.equal(cyrillic.ok, true);
  assert.equal(cyrillic.account.canonicalUsername, '\u043f\u0440\u0438\u043c\u0435\u0440');
});

test('U-UI-001 portal separates HTML CSS JS and hides helper APIs from visible UI', () => {
  const html = publicFile('index.html');
  const css = publicFile('styles.css');
  const js = publicFile('app.js');

  assert.match(html, /<link rel="stylesheet" href="\/styles\.css">/);
  assert.match(html, /<script src="\/app\.js" defer><\/script>/);
  assert.doesNotMatch(html, /<style\b/i);
  assert.doesNotMatch(html, /<script\b(?![^>]*src=)/i);
  assert.match(html, /id="authView"/);
  assert.match(html, /id="dashboardView"/);
  assert.match(html, /Student Login/);
  assert.match(html, /Student dashboard/i);

  for (const helper of ['/api/inspect', '/api/proxy-view', '/api/accounts']) {
    assert.equal(html.includes(helper), false);
    assert.equal(js.includes(helper), false);
  }

  assert.match(css, /\.auth-layout/);
  assert.match(css, /\.dashboard/);
  assert.match(js, /request\('\/health'\)/);
  assert.match(js, /request\('\/api\/session'\)/);
});

test('U-CP-001 checkpoint docs define completion criteria and evidence model', () => {
  const guide = fs.readFileSync(path.join(__dirname, '..', 'guide.md'), 'utf8');
  const samples = fs.readFileSync(path.join(__dirname, '..', 'docs', 'unicode-samples.md'), 'utf8');

  assert.match(guide, /CP2 là checkpoint kiểu CTF flag/);
  assert.match(guide, /Lab04 có 3 checkpoint chính/);
  assert.match(guide, /CP Problem Statement/);
  assert.match(guide, /CP1: Tạo hai student account có username hiển thị giống nhau/);
  assert.match(guide, /identity của profile trở nên mơ hồ/);
  assert.doesNotMatch(guide, /raw ACL can pass while canonical profile lookup returns/);
  assert.match(samples, /`café` - composed form: `U\+0063 U\+0061 U\+0066 U\+00E9`/);
  assert.match(samples, /`café` - decomposed form: `U\+0063 U\+0061 U\+0066 U\+0065 U\+0301`/);
  assert.match(samples, /`café \| first` and `café \| second`/);
  assert.match(samples, /visually the same to a human, not the same raw Unicode string/);

  for (let index = 1; index <= 3; index += 1) {
    const name = `CP${index}.md`;
    const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', name), 'utf8');

    assert.match(guide, new RegExp(`docs/${name}`));
    assert.match(doc, new RegExp(`# CP${index}:`));
    assert.match(doc, /## 3\. Completion Criteria/);
    assert.match(doc, /## 4\. Evidence To Submit/);
    assert.match(doc, /## 5\. Automated Check/);
  }

  const cp2 = fs.readFileSync(path.join(__dirname, '..', 'docs', 'CP2.md'), 'utf8');
  assert.match(cp2, /only flag-based checkpoint/);
  assert.match(cp2, /FLAG\{unicode_scholarship_review_route_mismatch\}/);

  for (const name of ['CP1.md', 'CP3.md']) {
    const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', name), 'utf8');
    assert.match(doc, /not flag-based|writing-based/);
  }
});

test('U-CP-002 active checkpoints are three Burp-led CPs with remediation in CP3', () => {
  const guide = fs.readFileSync(path.join(__dirname, '..', 'guide.md'), 'utf8');
  const docsDir = path.join(__dirname, '..', 'docs');
  const rootDeprecatedDir = path.join(__dirname, '..', '..', '..', 'deprecated');
  const activeCpFiles = fs.readdirSync(docsDir)
    .filter((name) => /^CP\d+\.md$/.test(name))
    .sort();

  assert.deepEqual(activeCpFiles, ['CP1.md', 'CP2.md', 'CP3.md']);
  assert.match(guide, /Burp Suite workflow/);
  assert.doesNotMatch(guide, /docs\/CP4\.md|docs\/CP5\.md|docs\/CP6\.md|docs\/CP7\.md|docs\/CP8\.md/);

  for (const name of activeCpFiles) {
    const doc = fs.readFileSync(path.join(docsDir, name), 'utf8');
    assert.match(doc, /Burp Suite Workflow/);
    assert.doesNotMatch(doc, /\bcurl\b/);
  }

  const cp3 = fs.readFileSync(path.join(docsDir, 'CP3.md'), 'utf8');
  assert.match(cp3, /Secure Mode Verification and Remediation Write-Up/);
  assert.match(cp3, /evidence-based and writing-based/);
  assert.match(cp3, /decode once, normalize, validate route boundaries, then dispatch/);
  assert.equal(fs.existsSync(path.join(rootDeprecatedDir, 'CP4.md')), true);
});

test('U-CP-003 merged CP3 preserves remediation requirements and archives standalone CP4', () => {
  const docsDir = path.join(__dirname, '..', 'docs');
  const rootDeprecatedDir = path.join(__dirname, '..', '..', '..', 'deprecated');
  const cp3 = fs.readFileSync(path.join(docsDir, 'CP3.md'), 'utf8');
  const archivedCp4 = fs.readFileSync(path.join(rootDeprecatedDir, 'CP4.md'), 'utf8');

  assert.equal(fs.existsSync(path.join(docsDir, 'CP4.md')), false);
  assert.match(cp3, /Identity remediation normalizes before uniqueness/);
  assert.match(cp3, /Route remediation: decode once/);
  assert.match(cp3, /At least one named regression test/);
  assert.match(archivedCp4, /# CP4: Remediation Write-Up/);
});

test('U-CP-004 checkpoint script accepts generic canonical-collision evidence', () => {
  const cp1 = fs.readFileSync(path.join(__dirname, '..', 'docs', 'CP1.md'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, 'test_checkpoints.sh'), 'utf8');

  assert.match(cp1, /Instructor-approved alternate username pairs/);
  assert.match(cp1, /same canonical username/);
  assert.match(script, /CP1_USER_A="\$\{CP1_USER_A:-café\}"/);
  assert.match(script, /CP1_USER_B="\$\{CP1_USER_B:-café\}"/);
  assert.match(script, /encodeURIComponent/);
  assert.match(script, /acl\.sessionUsername === acl\.requestedUsername/);
  assert.match(script, /acl\.returnedUsername !== acl\.sessionUsername/);
  assert.match(script, /acl\.requestedCanonicalUsername === acl\.returnedCanonicalUsername/);
  assert.match(script, /account\.username === acl\.returnedUsername/);
  assert.doesNotMatch(script, /grep -q '"requestedUsername":"café"'/);
});

test('U-DOC-001 glossary explains raw and canonical username examples', () => {
  // Glossary is consolidated in repo /docs; Lab 04 terms live under the
  // "## Lab 04 — Unicode Normalization" section as ### sub-headings.
  const repoGlossary = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'docs', 'glossary.md'),
    'utf8'
  );
  const lab04Section = repoGlossary
    .split(/\n## /)
    .find((s) => s.startsWith('Lab 04 — Unicode Normalization'));
  assert.ok(lab04Section, 'Lab 04 glossary section exists in docs/glossary.md');
  const glossary = lab04Section;
  const sections = glossary.split(/\n### /).slice(1);

  assert.match(glossary, /raw decomposed `café` \(`U\+0063 U\+0061 U\+0066 U\+0065 U\+0301`\)/);
  assert.match(glossary, /canonical composed `café` \(`U\+0063 U\+0061 U\+0066 U\+00E9`\)/);
  assert.match(glossary, /raw composed `café` \(`U\+0063 U\+0061 U\+0066 U\+00E9`\)/);
  assert.match(glossary, /the raw usernames `café` and `café` are different raw strings/);
  assert.match(glossary, /share the same canonical account key/);
  assert.match(glossary, /canonical key `café`/);
  assert.match(glossary, /fullwidth `ａｄｍｉｎ` can become canonical `admin`/);
  assert.match(glossary, /Kelvin sign `K` can become canonical `K`/);
  assert.match(glossary, /URL-decodes to the fullwidth slash `／`/);
  assert.match(glossary, /Latin `a` \(`U\+0061`\) and Cyrillic `а` \(`U\+0430`\)/);
  assert.equal(sections.length, 13);
  for (const section of sections) {
    assert.match(section, /Lab example:/);
  }
});

test('U-DOC-002 defense documentation and code describe remediation only', () => {
  const defenseDoc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'defense.md'), 'utf8');
  const defenseServer = fs.readFileSync(path.join(__dirname, '..', 'defense', 'src', 'server.js'), 'utf8');
  const defenseSecurity = fs.readFileSync(path.join(__dirname, '..', 'defense', 'src', 'security.js'), 'utf8');

  assert.match(defenseDoc, /# Defense Remediation/);
  assert.match(defenseDoc, /## Identity Canonicalization Remediation/);
  assert.match(defenseDoc, /## Route Canonicalization Remediation/);
  assert.match(defenseDoc, /## Diagnostic Display Remediation/);
  assert.match(defenseDoc, /### What changed/);
  assert.match(defenseDoc, /### Why it needed to change/);
  assert.match(defenseDoc, /### Why this change/);
  assert.match(defenseDoc, /normalizes and validates the username before registration, login, session binding, profile authorization, and profile lookup/);
  assert.match(defenseDoc, /decodes a path segment once, normalizes it, rejects canonical slashes/);
  assert.doesNotMatch(defenseDoc, /trainingFlag|FLAG\{/);
  assert.doesNotMatch(defenseServer, /insecureRouteSlug|trainingFlag|SCHOLARSHIP_FLAG/);
  assert.doesNotMatch(defenseSecurity, /function insecureRouteSlug|insecureRouteSlug,/);
});
