FROM node:20.18.1-bookworm-slim

ARG NEXT_VERSION=14.2.6
WORKDIR /app

COPY package.json package-lock.json package.patched.json package.patched-lock.json ./
RUN if [ "$NEXT_VERSION" = "14.2.10" ]; then \
      cp package.patched.json package.json && cp package.patched-lock.json package-lock.json; \
    elif [ "$NEXT_VERSION" != "14.2.6" ]; then \
      echo "Unsupported NEXT_VERSION: $NEXT_VERSION" >&2 && exit 64; \
    fi \
    && npm ci --ignore-scripts

COPY pages ./pages
COPY styles ./styles
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
