# Lab08 Setup

Requirements:

- Docker Engine or Docker Desktop with Compose v2.
- Enough memory for the pinned Chromium desktop image.
- No host DNS, hosts-file edits, VNC client, or host browser extension setup.

Start:

```bash
cd lab/lab08-xss-leak-redireacts
docker compose up --build
```

Open the GUI:

```text
https://127.0.0.1:3001/
```

Accept the local certificate warning. The GUI is provided by the pinned
LinuxServer Chromium image through Selkies/nginx. Lab traffic still originates
from Chromium inside Docker.

Stop and reset:

```bash
docker compose down
```

Troubleshooting:

- If port `3001` is busy, stop the other process or change only the host-side
  published port.
- If the GUI opens but Chromium shows a stale blank tab, restart the browser
  container. The compose file starts Chromium with
  `/tmp/lab08-chromium-profile` to avoid persistent session restore.
- If DNS names do not resolve inside the container browser, run
  `docker compose ps` and confirm `lab08-dns` is healthy.

Run static checks:

```bash
npm test
docker compose config
```
