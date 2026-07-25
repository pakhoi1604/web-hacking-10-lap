# infra/ — Lab07 Next.js Cache Chain

This lab has **no standalone proxy/cache infrastructure service**. The cache
surface being exercised (the CVE-style cache-poisoning chain) lives *inside* the
Next.js `victim` app itself — the Pages Router data cache and its route
classification (`__nextDataReq`, `x-now-route-matches`, `s-maxage` /
`stale-while-revalidate`). There is no reverse-proxy / CDN container to poison in
front of it.

This differs from labs that DO have an infra service:
- lab06, lab08 run a `dns` service under `infra/`.
- lab09 runs its edge/internal proxy + observer as dedicated services.

## What runs instead

`docker-compose.yml` defines only:
- `victim` — the Next.js target app (the cache lives here).
- `browser-runner` — an optional compose *profile* used by the test harness, not
  a production/infra component.

## Where the cache behaviour is explained

- Walkthrough: [`../guide.md`](../guide.md)
- Runtime contract (poison → replay, Gate 2/3): [`../runtime-contract.md`](../runtime-contract.md)
- Terms: [`../../../docs/glossary.md`](../../../docs/glossary.md) (Lab 07 section)

> This README exists to fill the skeleton's `infra/` slot honestly, without
> inventing a proxy that the vulnerability does not use.
