# Reproducibility

Pinned inputs so lab03 (SSRF via HTTP redirect loop) reproduces identically. All
container images are pinned by immutable `@sha256` digest; both compose files
share the same MinIO digest so the insecure victim and the secure defense run on
an identical backend.

## Container images

| Image | Tag | Digest |
|-------|-----|--------|
| node (victim + defense) | 20-alpine | `sha256:fb4cd12c85ee03686f6af5362a0b0d56d50c58a04632e6c0fb8363f609372293` |
| python (redirect-server) | 3.11-slim | `sha256:db3ff2e1800a8581e2c48a27c3995339d47bdf046da21c7627accd3d51053a93` |
| nginx (imds-mock) | alpine | `sha256:4a73073bd557c65b759505da037898b61f1be6cbcc3c2c3aeac22d2a470c1752` |
| minio/minio | RELEASE.2025-09-07T16-13-09Z | `sha256:14cea493d9a34af32f524e538b8346cf79f3321eff8e708c1e2960462bd8936e` |
| minio/mc (minio-init) | RELEASE.2025-08-13T08-35-41Z | `sha256:a7fe349ef4bd8521fb8497f55c6042871b2ae640607cf99d9bede5e9bdf11727` |

Pinned in: `victim/Dockerfile`, `defense/Dockerfile`,
`infra/redirect-server/Dockerfile`, `infra/imds-mock/Dockerfile`,
`infra/minio-init/Dockerfile`, `docker-compose.yml`, `docker-compose.secure.yml`.

To re-resolve a digest after intentionally bumping a tag:

```bash
docker pull <image>:<tag>
docker inspect --format='{{index .RepoDigests 0}}' <image>:<tag>
```

## Determinism knobs

- **Network topology fixed** — `lab_public` = `172.30.0.0/24`; `cloud_internal`
  = `169.254.169.0/24` with `internal: true` (no egress to Internet). The
  IMDS mock is pinned at static IP `169.254.169.254`.
- **SSRF allowlist fixed** — victim env `ALLOWED_FETCH_HOSTS=redirect-server`;
  `INTERNAL_TARGET_IP=169.254.169.254`. Only the redirect-server hostname is a
  legal server-side fetch target, so the exploit path is deterministic.
- **Redirect chain fixed** — `infra/redirect-server/app.py` increments
  `count` per hop and emits status `301 + count`; the diagnostic branch triggers
  at `stopAt=7` (drives CP4/CP5/CP6). `stopAt` and `to` are explicit query
  params, no randomness.
- **Per-hop fetch fixed** — `victim/src/fetcher.js` calls `curl` once per hop
  with `--max-time` and a 5000ms exec timeout; redirects are followed one hop at
  a time by app logic in `redirect-state.js`, not by `curl -L`.
- **Loot fixed** — MinIO root user `ec2datasynckey`, root password (fake)
  `FLAG{imds_secret_access_key_leaked}`; public bucket `manga-public`. Seed
  files under `infra/minio-init/files/` are a fixed set.

## Known non-pinned inputs

- **npm dependencies are not lockfile-pinned.** `victim/` and `defense/` declare
  `express: ^4.18.2` with no `package-lock.json`; `npm install` resolves the
  latest matching Express 4.x at build time. Express is not part of the exploit
  primitive (the SSRF is in `fetcher.js` + `redirect-state.js`), so this does not
  affect CP1–CP6. Pin with a committed lockfile if byte-identical builds are
  required later.

## Reset / rebuild

```bash
cd lab/lab03-redirect-loop

# insecure (victim)
docker compose -f docker-compose.yml down -v --remove-orphans
docker compose -f docker-compose.yml up -d --build

# secure (defense)
docker compose -f docker-compose.secure.yml down -v --remove-orphans
docker compose -f docker-compose.secure.yml up -d --build
```

## Regression gate

One-command differential proof (brings up both modes, asserts leak-on-victim /
no-leak-on-defense):

```bash
cd lab/lab03-redirect-loop
node tests/regression.mjs
```
