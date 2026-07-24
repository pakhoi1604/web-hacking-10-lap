FROM node:20.18.1-bookworm-slim

WORKDIR /app

# Defense is a self-contained copy of the victim with only the patch changes.
COPY package.json ./package.json
RUN npm install --ignore-scripts

COPY pages ./pages
COPY styles ./styles
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
