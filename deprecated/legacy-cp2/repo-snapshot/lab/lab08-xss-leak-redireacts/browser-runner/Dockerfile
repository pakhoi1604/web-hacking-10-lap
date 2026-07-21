FROM mcr.microsoft.com/playwright:v1.52.0-noble@sha256:891f067b28ce2b6ee763aca5ec49b16cede0c87eb35bf01c4f2d86d52cbf3af7

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libnss3-tools \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /work
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY baseline-runner.js ./baseline-runner.js
COPY fetch-matrix.js ./fetch-matrix.js
COPY fetch-audit.js ./fetch-audit.js
COPY navigation-classifier.js ./navigation-classifier.js
COPY navigation-audit.js ./navigation-audit.js
COPY environment-audit.js ./environment-audit.js
COPY pool-calibration.js ./pool-calibration.js
COPY pool-threshold-search.js ./pool-threshold-search.js
COPY pool-ordering-feasibility.js ./pool-ordering-feasibility.js
COPY runner.js ./runner.js
COPY start-runner.sh /usr/local/bin/start-lab08-runner.sh
RUN chmod +x /usr/local/bin/start-lab08-runner.sh

CMD ["/usr/local/bin/start-lab08-runner.sh"]
