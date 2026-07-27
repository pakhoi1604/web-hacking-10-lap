FROM node:22-bookworm@sha256:5647be709086c696ff32edaaf1c70cd26d1da6ab2b39c32f3c7b4c4a31957e37

# Shared libraries Chromium needs to launch. The Chromium *binary itself* is not
# from apt (non-deterministic) but is the revision bundled/pinned by the
# puppeteer version in package-lock.json — the determinism knob that matters for
# the lab (SameSite Lax-POST-2min, history.length semantics).
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates fonts-liberation \
      libasound2 libatk-bridge2.0-0 libatk1.0-0 libcairo2 libcups2 libdbus-1-3 \
      libdrm2 libexpat1 libgbm1 libglib2.0-0 libnspr4 libnss3 libpango-1.0-0 \
      libx11-6 libxcb1 libxcomposite1 libxdamage1 libxext6 libxfixes3 \
      libxkbcommon0 libxrandr2 \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -r pptruser \
    && useradd -r -g pptruser -G audio,video pptruser \
    && mkdir -p /home/pptruser/.cache/puppeteer \
    && chown -R pptruser:pptruser /home/pptruser

WORKDIR /app
RUN chown pptruser:pptruser /app
USER pptruser

# npm ci downloads the pinned Chromium into this cache (as pptruser).
ENV PUPPETEER_CACHE_DIR=/home/pptruser/.cache/puppeteer
COPY --chown=pptruser:pptruser package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --chown=pptruser:pptruser . .

EXPOSE 1337
CMD ["node", "index.js"]
