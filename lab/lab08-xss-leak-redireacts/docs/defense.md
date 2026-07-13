# Defense Notes

The defended design removes the state-dependent redirect target.

Before:

```text
guest -> https://guest.lab08.test/
user  -> https://user.lab08.test/
admin -> https://admin.lab08.test/
```

After:

```text
guest/user/admin -> https://landing.lab08.test/
```

## Run Secure Mode

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  up --build victim redirect-targets attacker observer proxy browser
```

The secure overlay sets `LAB_MODE=secure`. Test every provided training account
and confirm that each one reaches `https://landing.lab08.test/`.

## What This Teaches

The core fix is removing secret-dependent redirect topology. Headers are
supporting mitigations; they reduce accidental exposure and make browser
behavior more predictable, but they do not fix this class if the redirect target
still encodes private state.

Supporting controls in this lab include:

- `HttpOnly; Secure; SameSite=Lax` session cookies in HTTPS primary mode
- `Cache-Control: no-store`
- `Referrer-Policy: no-referrer`
- `Content-Security-Policy`
- `Cross-Origin-Opener-Policy`
- `Cross-Origin-Resource-Policy`

Role-specific training content can still exist after the common landing step.
It must not be encoded in the first cross-origin redirect destination.
