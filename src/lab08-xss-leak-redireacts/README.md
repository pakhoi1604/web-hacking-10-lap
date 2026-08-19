# Lab08 — Cross-Platform Insecure Browser XS-Leak

Lab08 provides a vulnerable XS-Leak redirect-host fixture and an opt-in
defense overlay. It runs a complete
local lab in Docker: victim, attacker, authoritative DNS, and a pinned Chromium
desktop container.

## Start

```bash
docker compose up --build
```

Open the browser GUI from the host:

```text
https://127.0.0.1:3001/
```

Accept the local certificate warning. This is the LinuxServer Chromium Selkies
web GUI, not a host-installed browser and not a custom noVNC stack.

The victim opens on its local-only login page. Use either toy account:

- `admin` / `admin` → `admin.victim.test/dashboard`
- `user` / `user` → `app.victim.test/dashboard`

The credentials only create the `paper_role` training session. The separate
attacker workflow continues to target `auth.victim.test/login` and is not
changed by this UI. Use the **Đăng xuất** button on either dashboard to clear
the toy session and return to the login page.

## Checkpoints

Đọc [guide.md](guide.md) trước. Guide nêu yêu cầu nộp bài cho CP1–CP3; các
file `docs/CP*.md` hướng dẫn chi tiết cách phân tích, dựng attacker và vá lab.

## Stop and reset

```bash
docker compose down
```

The browser uses a fresh `/tmp/lab08-chromium-profile` profile on container
startup. Removing containers resets the session.

## Boundaries

- No hosts-file edits.
- No host DNS setup.
- No VNC client installation.
- No manual architecture selection.
- Only `127.0.0.1:3001` is published to the host.

## Defense overlay (CP3)

Keep the attacker choreography unchanged, then run the defense copy of the
victim service:

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

The overlay builds `defense/` in place of the `victim` service. It does not
modify `victim/`, add a service, or publish another port. Defense routes every
valid role to the common `auth.victim.test/dashboard` destination and authorizes
the role server-side from an opaque session.

## Test

```bash
npm test
docker compose config
```

Fixture startup is not the same as exploit reproduction. A fixed-threshold PoC
can complete and still fail to reproduce the upstream behavioral signal.

## Browser version

`docker-compose.yml` pins the browser image by tag and immutable digest. The
lab targets Chromium M138 because this redirect-host exercise is a
version-sensitive Chromium experiment; do not replace the image without
rerunning the experiment. Confirm the running version with:

```bash
docker exec lab08-browser chromium --version
```
