# Lab04 Setup - Unicode Normalization

## Requirements

- Docker and Docker Compose.
- `curl` for checkpoint scripts.
- Node.js 20 or newer for local unit tests.

## Insecure mode

Start the lab:

```bash
cd lab/lab04-unicode-normalization
docker compose up --build
```

Open:

- App through proxy: `http://127.0.0.1:5004/`
- Health: `http://127.0.0.1:5004/health`
- Inspection: `http://127.0.0.1:5004/api/inspect?value=cafe%CC%81`

Run checkpoint tests:

```bash
./tests/test_checkpoints.sh
```

## Secure mode

Restart with secure override:

```bash
cd lab/lab04-unicode-normalization
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

Run secure regression tests:

```bash
./tests/test_secure.sh
```

## Local unit tests

Run named matrix tests without Docker:

```bash
cd lab/lab04-unicode-normalization
node --test tests/*.test.js
```

## Stop services

```bash
docker compose down
```

For secure mode cleanup:

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml down
```
