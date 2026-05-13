const express = require('express');

const app = express();
const port = Number.parseInt(process.env.PORT || '3001', 10);
const observations = [];

app.disable('x-powered-by');
app.use(express.json());
app.use(express.static(`${__dirname}/public`, {
  etag: false,
  lastModified: false,
  setHeaders(res) {
    res.setHeader('Cache-Control', 'no-store');
  },
}));

app.get('/health', (req, res) => {
  res.json({ ok: true, lab: 'lab06-attacker', observations: observations.length });
});

app.post('/debug', (req, res) => {
  observations.push({ at: new Date().toISOString(), body: req.body });
  res.json({ ok: true, observations: observations.length });
});

app.get('/debug', (req, res) => {
  res.json({ ok: true, observations });
});

app.listen(port, () => {
  console.log(`Lab06 attacker listening on ${port}`);
});
