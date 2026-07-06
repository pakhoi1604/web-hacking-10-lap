# Lab08 Environment Setup

Lab08 is designed for local Docker Compose use. Run commands from the lab
directory unless a command explicitly starts from the repository root.

## From The Repository Root

```bash
cd /home/khoipham/Projects/web-hacking-10-lap
node --test lab/lab08-xss-leak-redireacts/tests/*.test.js
docker compose -f lab/lab08-xss-leak-redireacts/docker-compose.yml config
docker compose \
  -f lab/lab08-xss-leak-redireacts/docker-compose.yml \
  -f lab/lab08-xss-leak-redireacts/docker-compose.secure.yml \
  config
```

For service startup and the browser runner, use the lab directory so relative
build contexts and result mounts resolve correctly:

```bash
cd /home/khoipham/Projects/web-hacking-10-lap/lab/lab08-xss-leak-redireacts
```

## Insecure Services

```bash
docker compose up --build victim redirect-targets attacker observer proxy
```

Local URLs:

- Victim: `http://127.0.0.1:5008/`
- Attacker: `http://127.0.0.1:5108/`
- Redirect targets: `http://127.0.0.1:5208/`, `http://127.0.0.1:5308/`,
  `http://127.0.0.1:5408/`, and `http://127.0.0.1:5508/`

The lab uses different localhost ports to create different origins while
keeping cookie behavior simple for the logged-in victim model.

Training victim accounts:

```text
maya / maya123
alex / alex123
sam  / sam123
```

Use insecure mode for CP1 and CP2. The victim entrypoint `/` sends different
logged-in sessions to different redirect target origins. Docker-internal DNS
aliases remain available for containers, but the host browser follows
localhost-port redirects and does not need `/etc/hosts` changes.

## Secure Overlay

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml \
  up --build victim redirect-targets attacker observer proxy
```

The secure overlay sets `LAB_MODE=secure` for the victim. Use it for CP3. All
training accounts should redirect to `http://127.0.0.1:5508/`.

## Browser Runner

The default browser-runner command executes the Phase 5 matrix:

```bash
SAMPLE_COUNT=3 docker compose --profile runner run --rm browser-runner
```

Useful knobs:

```bash
SAMPLE_COUNT=30 docker compose --profile runner run --rm browser-runner
HEADLESS=false docker compose --profile runner run --rm browser-runner
PHASE=phase1 docker compose --profile runner run --rm browser-runner
```

Expected Phase 5 outputs:

- `results/phase5/raw/attacker-observed/phase5-attacker-observed.json`
- `results/phase5/raw/ground-truth/phase5-ground-truth.json`
- `results/phase5/raw/debug-trace/phase5-debug-notes.json`
- `results/phase5/browser-metadata.json`
- `results/phase5/summary.md`

Inspect the summary with:

```bash
sed -n '1,220p' results/phase5/summary.md
```

## Phase 8 Noise Audit

Use Phase 8 when redesigning CP2 as a measurement-first exercise. This mode
does not add synthetic noise and does not filter rows. It records natural
browser/runtime variance so filtering rules can be decided later.

```bash
PHASE=phase8 SAMPLE_COUNT=100 docker compose --profile runner run --rm browser-runner
```

Expected Phase 8 outputs:

- `results/phase8/raw/attacker-observed/phase8-attacker-observed.json`
- `results/phase8/raw/ground-truth/phase8-ground-truth.json`
- `results/phase8/raw/debug-trace/phase8-debug-notes.json`
- `results/phase8/validation/phase8-noise-audit.json`
- `results/phase8/browser-metadata.json`
- `results/phase8/summary.md`

Inspect the validation-only noise audit with:

```bash
sed -n '1,220p' results/phase8/summary.md
```

## Common Path Mistakes

- Running `docker compose up` from the repository root without `-f` points at
  the wrong Compose context. Use the lab directory for service startup.
- Running the browser runner from the wrong directory can mount results in the
  wrong place. Use `lab/lab08-xss-leak-redireacts`.
- The observer is not exposed on localhost. It is intentionally
  Docker-network-only.
- Host browsers use localhost ports only. The `*.lab08.test` aliases are
  Docker-network names for containers and the browser runner.
