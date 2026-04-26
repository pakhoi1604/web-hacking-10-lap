const { curlOnce } = require('./fetcher');
const { assertInitialUrlAllowed, assertUrlAllowedEveryHop } = require('./security');

const MAX_HOPS = Number(process.env.MAX_REDIRECT_HOPS || 12);
const REDIRECT_CODE = {
  301: {
    name: 'moved permanently',
    handling: 'preserve-chain',
  },
  302: {
    name: 'found',
    handling: 'preserve-chain',
  },
  303: {
    name: 'see other',
    handling: 'switch-to-get',
  },
  304: {
    name: 'cache validation compatibility',
    handling: 'preserve-chain',
  },
};
const SECURE_REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

function isRedirectLike(response) {
  return response.statusCode >= 300 && response.statusCode < 400 && Boolean(response.headers.location);
}

function chainEntry(hop, url, response) {
  return {
    hop,
    url,
    statusCode: response.statusCode,
    headers: response.headers,
    body: response.body,
    transportError: response.transportError,
  };
}

async function fetchInsecure(startUrl) {
  await assertInitialUrlAllowed(startUrl);

  const ctx = {
    mode: 'insecure',
    chain: [],
    errorState: null,
  };
  let currentUrl = startUrl;

  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const response = await curlOnce(currentUrl);
    ctx.chain.push(chainEntry(hop, currentUrl, response));

    if (response.transportError) {
      if (ctx.errorState) {
        return { ctx, finalResponse: response };
      }
      const err = new Error('upstream fetch failed');
      err.status = 502;
      throw err;
    }

    if (isRedirectLike(response)) {
      const transition = REDIRECT_CODE[response.statusCode];

      if (!transition) {
        // Defense: unknown 3xx statuses are followed without diagnostic mode.
        // This keeps legacy redirect behavior but prevents ctx.chain exfiltration.
        // Intentionally no-op: the next URL is resolved and followed below.
      }

      currentUrl = new URL(response.headers.location, currentUrl).toString();
      continue;
    }

    return { ctx, finalResponse: response };
  }

  const err = new Error('too many redirects');
  err.status = 508;
  throw err;
}

async function fetchSecure(startUrl) {
  await assertUrlAllowedEveryHop(startUrl);

  const ctx = {
    mode: 'secure',
    chain: [],
    errorState: null,
  };
  let currentUrl = startUrl;

  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const response = await curlOnce(currentUrl);
    ctx.chain.push({
      hop,
      url: currentUrl,
      statusCode: response.statusCode,
    });

    if (response.transportError) {
      const err = new Error('upstream manifest is invalid');
      err.status = 502;
      throw err;
    }

    if (isRedirectLike(response)) {
      if (!SECURE_REDIRECT_CODES.has(response.statusCode)) {
        const err = new Error('upstream manifest is invalid');
        err.status = 502;
        throw err;
      }

      currentUrl = new URL(response.headers.location, currentUrl).toString();
      await assertUrlAllowedEveryHop(currentUrl);
      continue;
    }

    return { ctx, finalResponse: response };
  }

  const err = new Error('upstream manifest is invalid');
  err.status = 502;
  throw err;
}

module.exports = {
  fetchInsecure,
  fetchSecure,
};
