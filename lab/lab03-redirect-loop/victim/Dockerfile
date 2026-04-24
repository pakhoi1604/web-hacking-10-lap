FROM node:20-bullseye-slim

RUN apt-get update && apt-get install -y \
    git \
    libcurl4-openssl-dev \
    python3 \
    make \
    g++ \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json .
ENV npm_config_build_from_source=false
RUN npm install --omit=dev
COPY src/ ./src/
EXPOSE 3000
CMD ["node", "src/index.js"]