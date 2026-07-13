FROM mcr.microsoft.com/playwright:v1.61.0-noble

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libnss3-tools \
    novnc \
    openbox \
    socat \
    websockify \
    x11vnc \
    xvfb \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /browser
RUN npm install --omit=dev playwright@1.61.0
COPY start-browser.sh /usr/local/bin/start-lab08-browser.sh
RUN chmod +x /usr/local/bin/start-lab08-browser.sh

EXPOSE 6080 9222

CMD ["/usr/local/bin/start-lab08-browser.sh"]
