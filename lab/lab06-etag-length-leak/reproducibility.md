# Reproducibility

Pinned inputs so lab06 reproduces identically. All container images are pinned by
immutable `@sha256` digest; every Node service installs from a committed
`package-lock.json` with `npm ci`.

## Container images

| Image | Tag | Digest |
|-------|-----|--------|
| node (victim / attacker / defense) | 22-slim | `sha256:6c74791e557ce11fc957704f6d4fe134a7bc8d6f5ca4403205b2966bd488f6b3` |
| node (bot) | 22-bookworm | `sha256:5647be709086c696ff32edaaf1c70cd26d1da6ab2b39c32f3c7b4c4a31957e37` |
| coredns/coredns (dns) | 1.12.0 | `sha256:40384aa1f5ea6bfdc77997d243aec73da05f27aed0c5e9d65bfa98933c519d97` |
| debian (GUI build base, `infra/novnc`) | bookworm-slim | `sha256:abd67ffcfa541b485a3dff59865ab629aa048a6c613e639d36e7456b0b229241` |

## Node dependencies (pinned via package-lock.json + npm ci)

| Service | Package | Version |
|---------|---------|---------|
| victim / defense | express | 4.22.2 |
| victim / defense | express-session | 1.19.0 |
| victim / defense | ejs | 3.1.10 |
| attacker | fastify | 5.10.0 |
| bot | express | 5.2.1 |
| bot | express-rate-limit | 8.6.0 |
| bot | **puppeteer** | **24.43.1** |

### Bot Chromium (the determinism knob that matters)

The bot browser is **not** `apt install chromium` (version drifts with the Debian
mirror). It is the Chromium revision **bundled with `puppeteer@24.43.1`**, pinned
by `infra/bot/package-lock.json` and downloaded into
`/home/pptruser/.cache/puppeteer` during `npm ci`. This pins the behaviour the
attack depends on: the SameSite **Lax-allowing-unsafe 2-minute** exception and
`history.length` semantics.

*Residual (documented):* the Chromium runtime shared libraries are apt-installed
from the pinned bookworm base; their minor versions float within that base's apt
snapshot. They do not affect the browser behaviour the lab measures.

## Determinism knobs

- **Regression flag:** `tests/regression.mjs` runs with `FLAG=FLAG{a}` (1-char
  content) so one bot visit recovers the whole flag — a crisp positive signal.
- **Rate limit:** bot allows 3 report requests / 60s; the regression paces itself
  by polling the attacker log (no hard sleeps).
- **Cross-site names** are fixed by CoreDNS (`infra/dns/Corefile`):
  `attacker.test`→.10, `victim.test`→.20, `bot.test`→.21.
- The regression skips the `browser` (GUI) service — only `dns/web/attacker/bot`.

## M3 regression (automated before/after)

```bash
./script.sh regression        # = npm run regression = node tests/regression.mjs
```

One command drives the SAME reference exploit (`/solution`) against the insecure
victim and the patched `defense/` stack, reads verdicts from the attacker log
signals (`flag:` / `known:`), and writes `evidence/regression/summary.json` — the
committed proof that the vulnerable stack leaks `FLAG{a}` and the patched stack
leaks nothing (`FLAG{}`), tied to the pinned node digests recorded in that file.
`npm test` statically guards the artifact (`pass: true`). Regenerate it with the
command above; **never hand-edit the JSON.**

## Reset / rebuild

```bash
cd lab/lab06-etag-length-leak
docker compose down                 # stop + remove containers/networks
docker compose up -d --build        # rebuild from pinned inputs (insecure default)
```

To refresh a lockfile after a dependency change:

```bash
cd <service-dir> && npm install --package-lock-only
```
