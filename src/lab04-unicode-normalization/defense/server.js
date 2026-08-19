const { createApp } = require('./src/server');

const app = createApp();
const port = process.env.PORT || 3000;
const mode = 'defense';

app.listen(port, () => {
  console.log(`Lab04 Unicode Defense listening on ${port} (${mode})`);
});
