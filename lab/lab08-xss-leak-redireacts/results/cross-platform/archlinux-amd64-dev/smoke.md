# Arch Linux amd64 post-remediation smoke

Captured 2026-07-22 against the primary Linux amd64 fixture.

## Browser

`Chromium 138.0.7204.168 built on Debian GNU/Linux 12 (bookworm)`

## First-party session precondition

```text
GET http://auth.victim.test/lab/session/admin
303 Location: /lab
Set-Cookie: paper_role=admin; Path=/; HttpOnly; SameSite=Lax
```

The learner must then open `attacker.test` manually in a separate tab. This
smoke does not claim holder-pool occupancy or redirect-host oracle reproduction.
