const { etagLength, weakBodyEtag } = require('./etag');

const ETAG_HEADER_LIMIT = 17;
const TARGET_LENGTHS = {
  miss: 4095,
  hit: 4096,
};

const SURFACES = {
  search: {
    label: 'private note search hit/miss',
    parameter: 'q',
  },
  resource: {
    label: 'private collection/resource existence',
    parameter: 'id',
  },
  account: {
    label: 'account/dashboard state',
    parameter: 'state',
  },
};

function normalizeSurface(surface) {
  return Object.hasOwn(SURFACES, surface) ? surface : 'search';
}

function normalizeValue(value) {
  return String(value || '').trim().toLowerCase();
}

function hasSearchHit(session, value) {
  const needle = normalizeValue(value);
  if (!needle) {
    return false;
  }
  return session.notes.some((note) => note.toLowerCase().includes(needle));
}

function hasResourceHit(session, value) {
  const id = normalizeValue(value);
  return Boolean(id && session.collections[id]);
}

function hasAccountHit(session, value) {
  const state = normalizeValue(value);
  return Boolean(state && state === session.accountState);
}

function evaluateSurface(session, { surface = 'search', value = '' } = {}) {
  const normalizedSurface = normalizeSurface(surface);
  const normalizedValue = normalizeValue(value);
  const evaluators = {
    search: hasSearchHit,
    resource: hasResourceHit,
    account: hasAccountHit,
  };
  const hit = evaluators[normalizedSurface](session, normalizedValue);
  return {
    hit,
    label: SURFACES[normalizedSurface].label,
    parameter: SURFACES[normalizedSurface].parameter,
    surface: normalizedSurface,
    value: normalizedValue,
  };
}

function padToLength(prefix, targetLength) {
  const prefixLength = Buffer.byteLength(prefix, 'utf8');
  if (prefixLength > targetLength) {
    throw new Error(`probe body prefix is ${prefixLength} bytes, above target ${targetLength}`);
  }
  return `${prefix}${' '.repeat(targetLength - prefixLength)}`;
}

function escapeScriptString(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function buildProbeBody({ surface, value, hit }) {
  const safeSurface = escapeScriptString(surface);
  const safeValue = escapeScriptString(value);
  const prefix = [
    '/* Lab06 private script resource. */',
    `window.__LAB06_LAST_SURFACE__ = '${safeSurface}';`,
    `window.__LAB06_LAST_VALUE__ = '${safeValue}';`,
    `window.__LAB06_LAST_BRANCH__ = '${hit ? 'branch-b' : 'branch-a'}';`,
    '',
  ].join('\n');
  return padToLength(prefix, hit ? TARGET_LENGTHS.hit : TARGET_LENGTHS.miss);
}

function buildProbeResponse({ session, surface = 'search', value = '', mode = 'insecure' }) {
  const evaluation = evaluateSurface(session, { surface, value });
  const body = buildProbeBody(evaluation);

  if (mode === 'secure') {
    return {
      body,
      cacheControl: 'no-store',
      contentType: 'application/javascript; charset=utf-8',
      etag: null,
      ...evaluation,
      responseLength: Buffer.byteLength(body, 'utf8'),
    };
  }

  const etag = weakBodyEtag(body);
  return {
    body,
    cacheControl: 'private, max-age=0, must-revalidate',
    contentType: 'application/javascript; charset=utf-8',
    etag,
    etagLength: etagLength(etag),
    ...evaluation,
    responseLength: Buffer.byteLength(body, 'utf8'),
  };
}

function wouldTripHeaderLimit(ifNoneMatchHeader) {
  return etagLength(ifNoneMatchHeader) >= ETAG_HEADER_LIMIT;
}

module.exports = {
  ETAG_HEADER_LIMIT,
  SURFACES,
  TARGET_LENGTHS,
  buildProbeBody,
  buildProbeResponse,
  evaluateSurface,
  hasSearchHit,
  normalizeSurface,
  normalizeValue,
  wouldTripHeaderLimit,
};
