FROM node:20-alpine

RUN apk add --no-cache curl

WORKDIR /app
COPY package.json .
RUN npm install --build-from-source
COPY server.js .
COPY src/ ./src/
COPY public/ ./public/
CMD ["node", "server.js"]
