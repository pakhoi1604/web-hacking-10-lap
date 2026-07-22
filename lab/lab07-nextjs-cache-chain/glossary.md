# Lab07 Glossary

## SSR

Pages Router `getServerSideProps` renders at request time. Its normal policy is
private/no-store rather than shared-cacheable.

## SSG / ISR

Static generation and incremental static regeneration may legitimately use
shared-cache policy. `isr-control` is a contrast route, not an attack target.

## Data request

`__nextDataReq=1` asks Next.js for a JSON `pageProps` representation. This
gadget is independent from CVE-2024-46982.

## Classification gap

The poison-shaped response has `s-maxage=1, stale-while-revalidate` despite the
route being SSR. It does not alone prove replay.

## Replay

A normal victim request receives the poison representation: matching body
digest and `renderId`, plus the harmless marker.

## Ground truth

Gateway request logs and fixture boot/render events. They corroborate a run but
never decide the classifier outcome.
