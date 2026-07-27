FROM node:20.18.1-bookworm-slim@sha256:b2c8e0eb8a6aeeae33b2711f8f516003e27ee45804e270468d937b3214f2f0cc

WORKDIR /app

# Defense is a self-contained copy of the victim with only the patch changes.
COPY package.json ./package.json
RUN npm install --ignore-scripts

COPY pages ./pages
COPY styles ./styles
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
