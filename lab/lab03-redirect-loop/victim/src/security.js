const dns = require('dns').promises;
const net = require('net');

const SAFE_HOSTS = new Set(
  (process.env.ALLOWED_FETCH_HOSTS || 'redirect-server')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
);

function parseHttpUrl(input) {
  let parsed;

  try {
    parsed = new URL(input);
  } catch {
    const err = new Error('invalid url');
    err.status = 400;
    throw err;
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    const err = new Error('unsupported url scheme');
    err.status = 400;
    throw err;
  }

  return parsed;
}

function isDeniedIp(ip) {
  if (net.isIP(ip) === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;

    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  if (net.isIP(ip) === 6) {
    const lower = ip.toLowerCase();
    return lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
  }

  return false;
}

async function assertInitialUrlAllowed(input) {
  const parsed = parseHttpUrl(input);
  const host = parsed.hostname.toLowerCase();

  if (host.includes('169.254') || host === 'localhost' || host.endsWith('.localhost')) {
    const err = new Error('blocked host');
    err.status = 403;
    throw err;
  }

  if (net.isIP(host) && isDeniedIp(host)) {
    const err = new Error('blocked host');
    err.status = 403;
    throw err;
  }

  return parsed;
}

async function assertUrlAllowedEveryHop(input) {
  const parsed = await assertInitialUrlAllowed(input);
  const host = parsed.hostname.toLowerCase();

  if (SAFE_HOSTS.has(host)) {
    return parsed;
  }

  const addresses = net.isIP(host)
    ? [{ address: host }]
    : await dns.lookup(host, { all: true, verbatim: true });

  if (addresses.some((entry) => isDeniedIp(entry.address))) {
    const err = new Error('blocked redirect target');
    err.status = 403;
    throw err;
  }

  return parsed;
}

module.exports = {
  assertInitialUrlAllowed,
  assertUrlAllowedEveryHop,
  parseHttpUrl,
};
