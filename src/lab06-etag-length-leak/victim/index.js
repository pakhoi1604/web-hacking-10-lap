import express from "express";
import session from "express-session";
import crypto from "node:crypto";

// Ported near-verbatim from the SECCON CTF 14 "impossible-leak" challenge web app.
// The leak primitive is Express's DEFAULT weak ETag (W/"<size_hex>-<hash>"): the
// hex-encoded body size changes length by 1 byte when the response crosses a hex
// boundary (0xfff -> 0x1000). No Cache-Control is set on purpose so the browser
// heuristically caches and revalidates with If-None-Match on repeat navigation.
const db = new Map();
const getNotes = (id) => {
  if (!db.has(id)) db.set(id, []);
  return db.get(id);
};

const app = express()
  .set("view engine", "ejs")
  .use(express.urlencoded({ extended: false }))
  .use(
    session({
      // No `cookie.sameSite` set on purpose -> browser default (Lax) plus the
      // Lax-allowing-unsafe 2-minute exception that the cross-site CSRF relies on.
      secret: crypto.randomBytes(16).toString("base64"),
      resave: false,
      saveUninitialized: true,
    })
  );

// Health endpoint for compose healthcheck (not part of the original challenge).
app.get("/healthz", (req, res) => {
  res.type("text/plain").send("ok");
});

app.get("/", (req, res) => {
  const { query = "", rpad = "" } = req.query;
  const notes = getNotes(req.session.id).filter((note) => note.includes(query));
  // `rpad` is a GET-controllable response-size lever for teaching variant B
  // (reflected below, HTML-escaped). It does NOT affect note filtering. Capped
  // so a single request cannot inflate the response unboundedly.
  res.render("index", { notes, rpad: String(rpad).slice(0, 4096) });
});

app.post("/new", (req, res) => {
  const note = String(req.body.note).slice(0, 1024);
  getNotes(req.session.id).push(note);
  res.redirect("/");
});

app.listen(80, () => {
  console.log("lab06 victim listening on :80");
});
