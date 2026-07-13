# CP3 - Defended Redirect Topology

CP3 verifies that secure mode removes the XS-Leak by collapsing redirect
topology. The cookie setting is supporting context; it is not the primary fix.

## Run Secure Mode

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  up --build victim redirect-targets attacker observer proxy browser
```

Open noVNC at:

```text
http://127.0.0.1:6080
```

Inside Docker Chromium, log in with each training account at:

```text
https://victim.lab08.test/
```

All provided accounts should redirect to:

```text
https://landing.lab08.test/
```

## Evidence

Record insecure and secure redirect destinations side by side. The secure
destination should be common for every training account.

Role-specific training content belongs after the common landing design, not in
the first redirect target hostname.

## Explain

The core fix is removing secret-dependent redirect topology. Headers are
supporting mitigations. SameSite helps limit some credentialed cross-site
requests, but it does not fix a redirect XS-Leak if the redirect target still
depends on private state.
