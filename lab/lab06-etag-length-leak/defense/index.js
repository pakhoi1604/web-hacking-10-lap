import express from "express";
import session from "express-session";
import crypto from "node:crypto";

// PATCHED (defense) copy of the victim app. Identical behaviour + UI, but the
// ETag-length XS-Leak is closed with three layers. Each layer alone breaks the
// CP2 oracle; together they are defense-in-depth.
//
//   L1 (fix at source) — disable ETag: no size-dependent validator is emitted,
//       so there is no `If-None-Match` echo and no 1-byte boundary to push a
//       request over the header limit. This kills the leak even same-site.
//   L2 (fix at source) — Cache-Control: no-store: the browser must not store or
//       revalidate the private response, so no conditional request is ever sent.
//   L3 (defense in depth) — SameSite=Strict cookie: a cross-site top-level
//       navigation (the oracle) and the cross-site CSRF POST no longer carry the
//       bot's session, so the attacker measures an anonymous session with no flag
//       note. Only effective because attacker.test and web.victim.test are
//       genuinely cross-site.
const db = new Map();
const getNotes = (id) => {
  if (!db.has(id)) db.set(id, []);
  return db.get(id);
};

const app = express()
  .set("view engine", "ejs")
  // L1: turn off Express's default weak ETag (the size-hex validator).
  .set("etag", false)
  .use(express.urlencoded({ extended: false }))
  .use(
    session({
      secret: crypto.randomBytes(16).toString("base64"),
      resave: false,
      saveUninitialized: true,
      // L3: block the cookie on any cross-site request (oracle nav + CSRF POST).
      cookie: { sameSite: "strict", httpOnly: true },
    })
  );

// L2: never store/revalidate private responses -> no If-None-Match round-trip.
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// Health endpoint for compose healthcheck (not part of the original challenge).
app.get("/healthz", (req, res) => {
  res.type("text/plain").send("ok");
});

app.get("/", (req, res) => {
  const { query = "" } = req.query;
  const notes = getNotes(req.session.id).filter((note) => note.includes(query));
  res.render("index", { notes });
});

app.post("/new", (req, res) => {
  const note = String(req.body.note).slice(0, 1024);
  getNotes(req.session.id).push(note);
  res.redirect("/");
});

app.listen(3000, () => {
  console.log("lab06 defense (patched) listening on :3000");
});
