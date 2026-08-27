const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const docsDir = path.join(root, 'docs');
const checkpointNames = [
  'CP1-Understand.md',
  'CP2-Apply.md',
  'CP3-Analyze.md',
  'CP4-Evaluate.md'
];

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function readCheckpoint(fileName) {
  return fs.readFileSync(path.join(docsDir, fileName), 'utf8');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertMatches(content, patterns, label) {
  for (const pattern of patterns) {
    assert.match(content, pattern, `${label}: ${pattern}`);
  }
}

const checkpoints = Object.fromEntries(
  checkpointNames.map((fileName) => [fileName, readCheckpoint(fileName)])
);
const navigationCorpus = [read('README.md'), read('guide.md')].join('\n');
const learnerCorpus = [
  read('README.md'),
  read('guide.md'),
  read('docs/divergence-table.md'),
  ...checkpointNames.map((fileName) => read(path.join('docs', fileName)))
].join('\n');

test('Lab08 exposes exactly the four Bloom checkpoint documents', () => {
  const actual = fs.readdirSync(docsDir)
    .filter((fileName) => /^CP.*\.md$/.test(fileName))
    .sort();

  assert.deepEqual(actual, checkpointNames);
});

test('checkpoints declare Bloom level, safety, evidence, and the CP1-to-CP4 chain', () => {
  const expected = [
    {
      fileName: 'CP1-Understand.md',
      h1: /^# CP1 — Hiểu:/m,
      bloom: /Bloom: Hiểu \(Understand\)/,
      previous: /Cần trước: — \(bắt đầu từ đây\)/,
      next: /Tiếp theo: \[CP2-Apply\.md\]\(CP2-Apply\.md\)/
    },
    {
      fileName: 'CP2-Apply.md',
      h1: /^# CP2 — Áp dụng:/m,
      bloom: /Bloom: Áp dụng \(Apply\)/,
      previous: /Cần trước: \[CP1-Understand\.md\]\(CP1-Understand\.md\)/,
      next: /Tiếp theo: \[CP3-Analyze\.md\]\(CP3-Analyze\.md\)/
    },
    {
      fileName: 'CP3-Analyze.md',
      h1: /^# CP3 — Phân tích:/m,
      bloom: /Bloom: Phân tích \(Analyze\)/,
      previous: /Cần trước: \[CP2-Apply\.md\]\(CP2-Apply\.md\)/,
      next: /Tiếp theo: \[CP4-Evaluate\.md\]\(CP4-Evaluate\.md\)/
    },
    {
      fileName: 'CP4-Evaluate.md',
      h1: /^# CP4 — Đánh giá:/m,
      bloom: /Bloom: Đánh giá \(Evaluate\)/,
      previous: /Cần trước: \[CP3-Analyze\.md\]\(CP3-Analyze\.md\)/,
      next: /Tiếp theo: — \(kết thúc\)/
    }
  ];

  for (const item of expected) {
    const content = checkpoints[item.fileName];
    assert.match(content, item.h1, item.fileName);
    assert.match(content, item.bloom, item.fileName);
    assert.match(content, item.previous, item.fileName);
    assert.match(content, item.next, item.fileName);
    assert.match(content, /An toàn: .*cục bộ|An toàn: .*Docker/s, item.fileName);
    assert.match(content, /^## Mục tiêu$/m, item.fileName);
    assert.match(content, /^## Bài nộp$/m, item.fileName);
    assert.match(content, /^## Tiêu chí PASS$/m, item.fileName);
  }
});

test('CP1 stays understand-only and stops before attacker execution', () => {
  const cp1 = checkpoints['CP1-Understand.md'];

  assertMatches(cp1, [
    /Same-Origin Policy|SOP/,
    /role -> redirect hostname -> lexicographic scheduling/,
    /admin < ajjjjjjj < app/,
    /không phải chạy PoC|chưa chạy attacker|chưa chạy PoC timing/i
  ], 'CP1');
  assert.doesNotMatch(cp1, /SOCKETLIMIT|result\s*>\s*500|classifier|raw timing/i);
});

test('CP2 preserves the redirect-host PoC constants and fixed classifier', () => {
  const cp2 = checkpoints['CP2-Apply.md'];

  assertMatches(cp2, [
    /SOCKETLIMIT\s*=\s*255/,
    /sleep0\.attacker\.test/,
    /sleep254\.attacker\.test/,
    /\/360/,
    /360 (?:giây|seconds)/,
    /sleep1234\.attacker\.test/,
    /ajjjjjjj\.attacker\.test\/ajjjjjjj/,
    /00000000000000000000\.attacker\.test\/ssleep\/500/,
    /auth\.victim\.test\/login/,
    /20\/100\/20\/100\/100\/500/,
    /cache busting/i,
    /AbortController/,
    /result\s*>\s*500/
  ], 'CP2');
});

test('CP2 and CP3 keep forbidden oracle and tuning boundaries explicit', () => {
  const requiredBoundaries = [
    /cookie/i,
    /\bbody\b/i,
    /\bheader\b/i,
    /\bDOM\b/,
    /Location/,
    /server log/i,
    /DNS log/i,
    /debug endpoint/i,
    /observer log|debug observer/i,
    /server-side verdict/i,
    /role input/i,
    /expected answer|đáp án kỳ vọng/i,
    /retry-based classifier/i,
    /threshold/i,
    /holder count/i
  ];

  for (const fileName of ['CP2-Apply.md', 'CP3-Analyze.md']) {
    assertMatches(checkpoints[fileName], requiredBoundaries, fileName);
  }
});

test('CP3 protects analysis-only work, fixed threshold, and M2 evidence limits', () => {
  const cp3 = checkpoints['CP3-Analyze.md'];

  assert.match(cp3, /20 mẫu\/role|20 mẫu/);
  assert.match(cp3, /median/);
  assert.match(cp3, /P05\/P95/);
  assert.match(cp3, /confusion matrix/i);
  assert.match(cp3, /Type I|type-I/i);
  assert.match(cp3, /Type II|type-II/i);
  assert.match(cp3, /outlier/i);
  assert.match(cp3, /inconclusive/i);
  assert.match(cp3, /result\s*>\s*500/);
  assert.match(cp3, /Không chọn threshold mới|không lấy P05\/P95 để tạo ngưỡng mới/i);
  assert.match(cp3, /Không sửa `attacker\/`, `victim\/`, `defense\/`, Compose hoặc DNS/);
  assert.match(cp3, /M2/);
  assert.match(cp3, /không phải automated timing regression|không có automated timing regression/i);
});

test('CP4 evaluates the shipped reference defense without learner runtime edits', () => {
  const cp4 = checkpoints['CP4-Evaluate.md'];

  assert.match(cp4, /reference defense|defense đã ship|Bản vá tham chiếu/i);
  assert.match(cp4, /docker-compose\.secure\.yml/);
  assert.match(cp4, /defense\//);
  assert.match(cp4, /Không yêu cầu sửa `victim\/` hoặc `defense\/`/);
  assert.match(cp4, /Không yêu cầu sửa `victim\/`, `defense\/`, Compose, DNS hoặc attacker runtime/);
  assert.match(cp4, /auth\.victim\.test\/dashboard/);
  assert.match(cp4, /opaque server-side session|server-side .*opaque session/i);
  assert.match(cp4, /CORS/);
  assert.match(cp4, /SameSite/);
  assert.match(cp4, /COOP/);
  assert.match(cp4, /cache/i);
  assert.match(cp4, /timing/i);
  assert.match(cp4, /Positive controls|positive-control/i);
  assert.match(cp4, /M2/);
});

test('navigation links all four checkpoint files and removes stale CP1-CP3 links', () => {
  for (const fileName of checkpointNames) {
    assert.match(navigationCorpus, new RegExp(`docs/${escapeRegex(fileName)}`));
  }

  assert.doesNotMatch(navigationCorpus, /docs\/CP[123]\.md/);
  assert.doesNotMatch(navigationCorpus, /CP1–CP3|CP1-CP3/);
});

test('learner docs describe the HTTP noVNC GUI and reject stale Selkies HTTPS guidance', () => {
  assert.match(learnerCorpus, /http:\/\/127\.0\.0\.1:3001\/vnc\.html\?autoconnect=true&resize=remote/);
  assert.match(learnerCorpus, /Chromium M138/);
  assert.doesNotMatch(learnerCorpus, /https:\/\/127\.0\.0\.1:3001|Selkies|certificate warning/i);
});

test('relative markdown links in Lab08 learner docs resolve locally', () => {
  const sources = [
    'README.md',
    'guide.md',
    ...checkpointNames.map((fileName) => path.join('docs', fileName))
  ];
  const markdownLink = /\[[^\]]+\]\(([^)]+)\)/g;

  for (const source of sources) {
    const content = read(source);
    for (const match of content.matchAll(markdownLink)) {
      const target = match[1].trim();
      if (/^(?:https?:|mailto:|#)/i.test(target)) {
        continue;
      }

      const withoutFragment = target.split('#')[0];
      if (!withoutFragment) {
        continue;
      }

      const resolved = path.resolve(path.dirname(path.join(root, source)), decodeURIComponent(withoutFragment));
      assert.ok(fs.existsSync(resolved), `${source} -> ${target}`);
    }
  }
});

test('divergence table documents the shipped defense and M2 boundary', () => {
  const divergence = read('docs/divergence-table.md');

  assert.doesNotMatch(divergence, /Not implemented|Insecure-only plan/);
  assert.match(divergence, /defense\//);
  assert.match(divergence, /auth\.victim\.test\/dashboard/);
  assert.match(divergence, /M2/);
});
