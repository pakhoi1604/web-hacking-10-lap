const { createApp } = require('./src/app');
const http = require('node:http');
const { TRAINING_MAX_HEADER_SIZE } = require('./src/lab-model');

const port = Number.parseInt(process.env.PORT || '3000', 10);
const mode = process.env.LAB_MODE || 'insecure';
const maxHeaderSize = Number.parseInt(process.env.TRAINING_MAX_HEADER_SIZE || String(TRAINING_MAX_HEADER_SIZE), 10);
const app = createApp({ mode });

http.createServer({ maxHeaderSize }, app).listen(port, () => {
  console.log(`Lab06 victim listening on ${port} in ${mode} mode with maxHeaderSize=${maxHeaderSize}`);
});
