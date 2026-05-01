const { createApp } = require('./src/server');

const app = createApp();
const port = process.env.PORT || 3000;
const mode = process.env.LAB_MODE || 'insecure';

app.listen(port, () => {
  console.log(`Lab04 Unicode Archive listening on ${port} (${mode})`);
});
