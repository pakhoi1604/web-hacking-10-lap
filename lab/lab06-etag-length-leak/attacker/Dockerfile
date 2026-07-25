FROM node:22-slim

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY . .

EXPOSE 80
CMD ["node", "index.js"]
