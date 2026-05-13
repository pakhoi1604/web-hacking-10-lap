const { createApp } = require('./src/app');

const port = Number.parseInt(process.env.PORT || '3000', 10);
const mode = process.env.LAB_MODE || 'insecure';
const app = createApp({ mode });

app.listen(port, () => {
  console.log(`Lab06 victim listening on ${port} in ${mode} mode`);
});
