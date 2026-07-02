# Lab08 Phase 1 Environment

Phase 1 uses Docker Compose and a Dockerized Playwright Chromium runner.

```bash
cd lab/lab08-xss-leak-redireacts
docker compose up --build victim redirect-targets attacker observer proxy
docker compose --profile runner run --rm browser-runner
```

The proxy exposes the victim at `127.0.0.1:5008` and the attacker at
`127.0.0.1:5108`. The browser runner uses Docker network hostnames such as
`victim.lab08.test`, `attacker.lab08.test`,
`guest.lab08.test`, `user.lab08.test`, `admin.lab08.test`, and
`landing.lab08.test`.

The observer service is Docker-network-only. It records ground-truth events for
validation but is not exposed as a student-facing or attacker-facing origin.

Phase 1 is a feasibility spike. It measures candidate browser-observable
surfaces and writes evidence under `results/phase1/`; it does not claim the
Chrome connection-pool prioritization oracle was reproduced unless the raw
attacker-observed data supports that exact result.
