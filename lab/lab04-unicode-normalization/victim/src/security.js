const MAX_IDENTIFIER_LENGTH = 32;
const COMPATIBILITY_FORM = 'NFKC';
const STORAGE_FORM = 'NFC';
const CONFUSABLES = new Set(['\u0430', '\u03b1', '\u0391', '\u212a']);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function codePoints(value) {
  return Array.from(String(value)).map((char) => {
    const hex = char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
    return `U+${hex}`;
  });
}

function bytesUtf8(value) {
  return Array.from(Buffer.from(String(value), 'utf8')).map((byte) => `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`);
}

function normalizeIdentifier(value) {
  return String(value).normalize(COMPATIBILITY_FORM).normalize(STORAGE_FORM);
}

function hasCombiningMark(value) {
  return /\p{M}/u.test(value);
}

function isOnlyMarksOrSpace(value) {
  const stripped = String(value).replace(/[\p{M}\s]/gu, '');
  return stripped.length === 0;
}

function scriptSet(value) {
  const scripts = new Set();
  for (const char of String(value)) {
    if (/\p{Script=Latin}/u.test(char)) scripts.add('Latin');
    else if (/\p{Script=Greek}/u.test(char)) scripts.add('Greek');
    else if (/\p{Script=Cyrillic}/u.test(char)) scripts.add('Cyrillic');
  }
  return scripts;
}

function hasMixedSensitiveScripts(value) {
  return scriptSet(value).size > 1;
}

function hasKnownConfusable(value) {
  return Array.from(String(value)).some((char) => CONFUSABLES.has(char));
}

function validateIdentifierRaw(value) {
  const text = String(value);
  if (text.length < 1 || text.length > MAX_IDENTIFIER_LENGTH) {
    return { ok: false, error: 'identifier length must be 1-32 characters' };
  }
  if (!/^[\p{L}\p{N}\p{M}_-]+$/u.test(text)) {
    return { ok: false, error: 'identifier contains characters outside the lab allowlist' };
  }
  return { ok: true };
}

function validateIdentifierSecure(rawValue) {
  const raw = String(rawValue);
  const canonical = normalizeIdentifier(raw).trim();
  const rawValidation = validateIdentifierRaw(canonical);

  if (!rawValidation.ok) return { ...rawValidation, canonical };
  if (isOnlyMarksOrSpace(canonical)) {
    return { ok: false, error: 'identifier must contain a visible base character', canonical };
  }
  if (hasMixedSensitiveScripts(raw) || hasMixedSensitiveScripts(canonical)) {
    return { ok: false, error: 'mixed-script identifiers are blocked for account IDs', canonical };
  }
  if (hasKnownConfusable(raw) || hasKnownConfusable(canonical)) {
    return { ok: false, error: 'confusable-sensitive identifier is blocked', canonical };
  }

  return { ok: true, canonical };
}

function decodePercentOnce(value) {
  const raw = String(value);
  if (/%(?![0-9A-Fa-f]{2})/.test(raw)) {
    return { ok: false, error: 'malformed percent encoding' };
  }
  try {
    const decoded = decodeURIComponent(raw);
    if (/%2f|%2e|%5c/i.test(decoded)) {
      return { ok: false, error: 'double-encoded path control sequence' };
    }
    return { ok: true, decoded };
  } catch {
    return { ok: false, error: 'invalid UTF-8 in percent encoding' };
  }
}

function analyzeText(value) {
  const raw = String(value || '');
  const nfc = raw.normalize('NFC');
  const nfd = raw.normalize('NFD');
  const nfkc = raw.normalize('NFKC');
  const nfkd = raw.normalize('NFKD');
  const rawCodePoints = codePoints(raw);
  const maxShownCodePoints = 48;

  return {
    raw,
    escapedRaw: escapeHtml(raw),
    bytesUtf8: bytesUtf8(raw),
    codePoints: rawCodePoints.slice(0, maxShownCodePoints),
    totalCodePoints: rawCodePoints.length,
    codePointsTruncated: rawCodePoints.length > maxShownCodePoints,
    forms: { NFC: nfc, NFD: nfd, NFKC: nfkc, NFKD: nfkd },
    formCodePoints: {
      NFC: codePoints(nfc),
      NFD: codePoints(nfd),
      NFKC: codePoints(nfkc),
      NFKD: codePoints(nfkd),
    },
    flags: {
      containsCombiningMark: hasCombiningMark(raw),
      mixedSensitiveScripts: hasMixedSensitiveScripts(raw),
      knownConfusable: hasKnownConfusable(raw),
      onlyMarksOrSpace: isOnlyMarksOrSpace(raw),
    },
  };
}

function canonicalRouteSlug(rawSegment) {
  const decoded = decodePercentOnce(rawSegment);
  if (!decoded.ok) return decoded;

  const canonical = decoded.decoded.normalize(COMPATIBILITY_FORM).normalize(STORAGE_FORM);
  if (/[\/\\]/.test(canonical) || canonical.includes('..')) {
    return { ok: false, error: 'canonical route escapes the docs slug boundary', decoded: decoded.decoded, canonical };
  }
  if (!/^[\p{L}\p{N}_-]{1,40}$/u.test(canonical)) {
    return { ok: false, error: 'canonical route slug is outside the allowlist', decoded: decoded.decoded, canonical };
  }
  return { ok: true, decoded: decoded.decoded, canonical };
}

function insecureRouteSlug(rawSegment) {
  const decoded = decodePercentOnce(rawSegment);
  if (!decoded.ok) return decoded;
  const canonical = decoded.decoded.normalize(COMPATIBILITY_FORM).normalize(STORAGE_FORM);
  return { ok: true, decoded: decoded.decoded, canonical };
}

module.exports = {
  analyzeText,
  bytesUtf8,
  canonicalRouteSlug,
  codePoints,
  decodePercentOnce,
  escapeHtml,
  hasKnownConfusable,
  hasMixedSensitiveScripts,
  insecureRouteSlug,
  normalizeIdentifier,
  validateIdentifierRaw,
  validateIdentifierSecure,
};
