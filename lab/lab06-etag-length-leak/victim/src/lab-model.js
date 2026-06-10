const { etagLength, weakBodyEtag } = require('./etag');

const TRAINING_MAX_HEADER_SIZE = 1700;
const NAV_COMPONENT_LENGTH = 520;
const CACHEABLE_PRIVATE = 'private, max-age=0, must-revalidate';
const NOTE_VIEW_MODES = ['compact', 'detailed'];
const CP1_HIT_QUERY = 'release';
const CP1_MISS_QUERY = 'no-such-volume';
const CP2_PREFIX = 'FLAG{';
const CP2_CANDIDATES = ['m', 'x', 'r', '7'];
const TRAINING_FLAG = 'FLAG{manga_cache}';

function normalizeView(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return NOTE_VIEW_MODES.includes(normalized) ? normalized : 'compact';
}

function normalizeQuery(value) {
  return String(value || '').trim();
}

function isFlagPrefix(query) {
  return normalizeQuery(query).startsWith(CP2_PREFIX);
}

function noteMatchesQuery(note, query) {
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) {
    return false;
  }
  const haystack = `${note.title}\n${note.body}`;
  if (isFlagPrefix(normalizedQuery)) {
    return haystack.includes(normalizedQuery);
  }
  return haystack.toLowerCase().includes(normalizedQuery.toLowerCase());
}

function searchNotes(notes, query) {
  const normalizedQuery = normalizeQuery(query);
  return notes.filter((note) => noteMatchesQuery(note, normalizedQuery));
}

function buildPrivateMetadata({ body, mode = 'insecure' }) {
  if (mode === 'secure') {
    return {
      bodyLength: Buffer.byteLength(body, 'utf8'),
      cacheControl: 'no-store',
      etag: null,
      etagLength: 0,
    };
  }

  const etag = weakBodyEtag(body);
  return {
    bodyLength: Buffer.byteLength(body, 'utf8'),
    cacheControl: CACHEABLE_PRIVATE,
    etag,
    etagLength: etagLength(etag),
  };
}

module.exports = {
  CACHEABLE_PRIVATE,
  CP1_HIT_QUERY,
  CP1_MISS_QUERY,
  CP2_CANDIDATES,
  CP2_PREFIX,
  NAV_COMPONENT_LENGTH,
  NOTE_VIEW_MODES,
  TRAINING_FLAG,
  TRAINING_MAX_HEADER_SIZE,
  buildPrivateMetadata,
  isFlagPrefix,
  normalizeQuery,
  normalizeView,
  noteMatchesQuery,
  searchNotes,
};
