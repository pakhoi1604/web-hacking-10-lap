FROM mcr.microsoft.com/playwright:v1.61.0-noble

WORKDIR /work
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY phase1.js ./phase1.js

CMD ["node", "phase1.js"]
