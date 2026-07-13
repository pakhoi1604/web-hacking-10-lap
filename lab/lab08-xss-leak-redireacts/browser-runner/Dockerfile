FROM mcr.microsoft.com/playwright:v1.61.0-noble

WORKDIR /work
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY baseline-runner.js ./baseline-runner.js
COPY fetch-matrix.js ./fetch-matrix.js
COPY fetch-audit.js ./fetch-audit.js
COPY navigation-classifier.js ./navigation-classifier.js
COPY navigation-audit.js ./navigation-audit.js
COPY runner.js ./runner.js

CMD ["node", "runner.js"]
