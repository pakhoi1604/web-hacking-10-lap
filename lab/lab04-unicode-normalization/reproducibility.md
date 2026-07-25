# Reproducibility

Pinned inputs so lab04 (Unicode normalization) reproduces identically. Container
images are pinned by immutable `@sha256` digest; Node dependencies are pinned by
committed `package-lock.json` and installed with `npm ci`. The insecure victim
and the secure defense run on the same victim image — only `LAB_MODE` differs.

## Container images

| Image | Tag | Digest |
|-------|-----|--------|
| node (victim + defense) | 20-alpine | `sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293` |
| nginx (proxy) | 1.27-alpine | `sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10` |

Pinned in: `victim/Dockerfile`, `defense/Dockerfile`, `infra/Dockerfile`.

## Node dependencies

- `victim/package-lock.json` and `defense/package-lock.json` are committed;
  `express` resolves to `4.22.2`.
- Both Dockerfiles install with `npm ci --omit=dev` (no `npm install`, no
  `--build-from-source`), so dependency resolution is deterministic.

To re-resolve an image digest after intentionally bumping a tag:

```bash
docker pull <image>:<tag>
docker inspect --format='{{index .RepoDigests 0}}' <image>:<tag>
```

To refresh a lockfile after intentionally changing `package.json`:

```bash
cd victim && npm install --package-lock-only
```

## Determinism knobs

- **Topology fixed** — one `victim` (Node, `PORT=3000`) behind one `proxy`
  (nginx `listen 8080`, `upstream victim:3000`) on the `lab04_net` bridge
  network. Only the proxy is published, at `127.0.0.1:5004:8080`.
- **Two-layer parse fixed** — the proxy blocks the *literal* `/admin` path
  (`location ^~ /admin` → 403) but forwards the raw URI otherwise. The fullwidth
  solidus payload `%EF%BC%8Fadmin` is not literal `/admin`, so it passes the
  proxy and is decoded + normalized to `/admin` only inside the app. This
  proxy-vs-app normalization gap is the CP2 exploit surface.
- **Mode switch fixed** — `LAB_MODE=insecure` (default, `docker-compose.yml`)
  vs `LAB_MODE=secure` (`docker-compose.secure.yml` override). No other input
  differs between the two runs.
- **Flag fixed** — CP2 training flag is the constant
  `FLAG{unicode_scholarship_review_route_mismatch}`. No randomness anywhere.

## Reset / rebuild

```bash
# insecure victim
docker compose down -v --remove-orphans
docker compose up --build

# secure defense (same victim image, LAB_MODE=secure)
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

## One-command M3 regression gate

```bash
node tests/regression.mjs
```

Brings up the insecure victim and the secure defense in turn on port `5004`,
runs the same CP1 (ACL bypass) and CP2 (flag route) probes against each, and
asserts the exploit leaks on the victim but not on the defense. Writes fresh
evidence to `evidence/{insecure,secure}/`.
