# Lab08 Defense

CP3 fixes the lab by changing the redirect design, not by hiding the leak with
headers.

The insecure topology encodes the logged-in victim session in the redirect
hostname. The secure topology removes that dependency:

```text
all training accounts -> http://127.0.0.1:5508/
```

The core fix is removing secret-dependent redirect topology. Headers are
supporting mitigations. They reduce accidental data exposure and make browser
behavior more predictable, but they do not remove the CP2 inference target if a
secret still chooses the redirect hostname.

## Run Secure Mode

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  up --build victim redirect-targets attacker observer proxy
```

The overlay sets:

```text
LAB_MODE=secure
```

## Expected Result

For every training account, visiting `/` must return a `Location` header under
`http://127.0.0.1:5508/`.

The redirect targets return portal dashboard UIs. In secure mode, the first
attacker-observable redirect destination is the common Landing Portal rather
than a role-specific portal.

Students should be able to explain:

- what they predicted before running secure mode,
- what evidence showed the topology was unified,
- why seeing the landing portal does not mean the leak still exists.

Role-specific toy behavior belongs after the common landing design. In this lab,
the victim `/role-area` endpoint can show training content after landing, but it
does not select a redirect target.

## Supporting Headers

The victim and redirect-target services use supporting hardening headers such
as:

- `Cache-Control: no-store`
- `Referrer-Policy: no-referrer`
- `Content-Security-Policy`
- `Cross-Origin-Opener-Policy`
- `Cross-Origin-Resource-Policy` on redirect-target responses
- `X-Content-Type-Options: nosniff`
- fake session cookie attributes `HttpOnly` and `SameSite=Lax`

These headers are worth keeping, but they are not the primary defense for this
lab. The primary defense is topology unification before attacker-observable
browser policy side effects occur.
