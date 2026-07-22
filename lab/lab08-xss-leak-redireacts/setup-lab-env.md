# Lab08 Setup

Current phase requirement:

- Node.js, only for static contract tests.
- Docker with Compose v2, for later runtime phases.

Run the implemented phase 1–2 checks:

```bash
cd lab/lab08-xss-leak-redireacts
npm test
```

The intended final student entrypoint remains:

```text
https://localhost:3001/
```

Do not add host DNS or hosts-file entries. Lab hostnames such as
`auth.victim.test` and `attacker.test` are Docker-network names only.
