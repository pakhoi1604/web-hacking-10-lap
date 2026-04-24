FROM node:20-slim

RUN apt-get update && apt-get install -y \
    git \
    libcurl4-openssl-dev \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json .
RUN npm install --build-from-source
COPY server.js .
COPY public/ ./public/

CMD ["node", "server.js"]
