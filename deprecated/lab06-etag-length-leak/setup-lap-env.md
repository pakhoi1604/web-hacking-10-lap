# Lab06 Setup

## Requirements

- Docker with Docker Compose.
- Chromium or Chrome for the browser harness.
- Optional: Burp Suite Community, browser DevTools, or OWASP ZAP for HTTP evidence.

No cloud service or external target is required.

## Local URLs

The lab uses localhost-only ports and does not require host-file changes:

- victim: `http://localhost:5006`
- attacker harness: `http://localhost:5106`

## Insecure Mode

```bash
cd lab/lab06-etag-length-leak
docker compose up --build
```

Then open:

- victim: `http://localhost:5006`
- attacker harness: `http://localhost:5106`

Checkpoint helper:

```bash
./tests/test_checkpoints.sh
```

## Browser Runner

```bash
cd lab/lab06-etag-length-leak
docker compose --profile test run --rm browser-runner
```

## Secure Mode

Secure mode is CP3 remediation and regression.

```bash
cd lab/lab06-etag-length-leak
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

Then run:

```bash
./tests/test_secure.sh
```

## Reset

Stop containers with `Ctrl+C`, then run:

```bash
docker compose down
```

The app stores only in-memory toy notes, so restarting resets the lab state.
