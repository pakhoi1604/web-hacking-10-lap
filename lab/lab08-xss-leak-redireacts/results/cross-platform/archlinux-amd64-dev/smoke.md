# Arch Linux amd64 Development Smoke

Captured: 2026-07-22 12:52 Asia/Ho_Chi_Minh

This is a local development smoke bundle. It does not satisfy the planned
Windows, Ubuntu, macOS Intel, or macOS Apple Silicon support claims.

## Host and runtime

- Host: Arch Linux, kernel `7.1.3-arch1-1`, CPU `x86_64`
- Docker client/server: `29.6.1`
- Docker Compose: `5.3.1`
- Docker architecture: `linux/amd64`
- Browser image:
  `lscr.io/linuxserver/chromium:version-11e602ae@sha256:9c02377ec07e76c02fe95cb3857981775a94428cfb79d110513815ca46ea0c79`
- Selected image architecture: `linux/amd64`
- Chromium:
  `Chromium 150.0.7871.124 built on Debian GNU/Linux 13 (trixie)`

## Static checks

```text
npm test
tests 7, pass 7, fail 0

docker compose config
pass
```

## Startup and GUI

```text
docker compose ps --format json
victim: healthy
attacker: healthy
dns: healthy
browser: running

docker port lab08-browser 3001
127.0.0.1:3001

curl -k -I --max-time 10 https://127.0.0.1:3001/
HTTP/1.1 200 OK
Server: nginx
```

The browser process includes the frozen startup flags:

```text
--user-data-dir=/tmp/lab08-chromium-profile
--disable-session-crashed-bubble
--new-window http://auth.victim.test/lab
```

## Internal DNS

Inside the browser container:

```text
auth.victim.test          -> 172.28.240.20
admin.victim.test         -> 172.28.240.20
app.victim.test           -> 172.28.240.20
attacker.test             -> 172.28.240.10
0.attacker.test           -> 172.28.240.10
sleep1234.attacker.test   -> 172.28.240.10
google.com                -> blocked / no lab DNS result
```

## Session flow

```text
GET http://auth.victim.test/lab/session/admin
303 Location: http://attacker.test/
Set-Cookie: paper_role=admin; Path=/; HttpOnly; SameSite=Lax

GET http://auth.victim.test/login with paper_role=admin
303 Location: http://admin.victim.test/0

GET http://auth.victim.test/login with paper_role=user
303 Location: http://app.victim.test/0
```

## Attacker endpoint preconditions

```text
GET http://ajjjjjjj.attacker.test/ajjjjjjj
204 in ~0.001s

GET http://clock500.attacker.test/clock500
204 in ~0.502s

holder capacity
requested=255 opened=255
```

## Taxonomy

Fixture status: `UPSTREAM_POC_COMPLETED`

Behavioral oracle reproduction: not claimed. A later fixed-threshold run must
record either `UPSTREAM_FIXED_THRESHOLD_FAILED` or
`UPSTREAM_POC_BEHAVIOR_REPRODUCED` without changing the threshold, order,
holder count, waits, flags, or classifier.
