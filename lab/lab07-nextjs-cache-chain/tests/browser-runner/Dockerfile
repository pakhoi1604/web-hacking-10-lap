FROM mcr.microsoft.com/playwright:v1.61.1-noble

WORKDIR /runner

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY browser-replay.mjs ./

CMD ["node", "browser-replay.mjs"]
