FROM node:22-bookworm

WORKDIR /app
COPY server.js ./server.js
COPY dashboard-template.js ./dashboard-template.js
COPY portal-data.js ./portal-data.js
COPY public ./public

EXPOSE 3000
CMD ["node", "server.js"]
