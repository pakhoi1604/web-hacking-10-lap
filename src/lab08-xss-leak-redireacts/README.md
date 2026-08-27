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
http://127.0.0.1:3001/vnc.html?autoconnect=true&resize=remote
```

This is a plain HTTP noVNC viewer on loopback. The browser inside that desktop
is the pinned Chromium M138 container, not a host-installed browser.

The victim opens on its local-only login page. Use either toy account:

- `admin` / `admin` → `admin.victim.test/dashboard`
- `user` / `user` → `app.victim.test/dashboard`

The credentials only create the `paper_role` training session. The separate
attacker workflow continues to target `auth.victim.test/login` and is not
changed by this UI. Use the **Đăng xuất** button on either dashboard to clear
the toy session and return to the login page.

## Checkpoints

Đọc [guide.md](guide.md) trước. Lab08 dùng bốn checkpoint theo Bloom:

- [CP1 — Hiểu](docs/CP1-Understand.md): nhận diện SOP boundary và redirect
  topology tạo timing hypothesis.
- [CP2 — Áp dụng](docs/CP2-Apply.md): tự dựng attacker choreography với
  classifier cố định `result > 500`.
- [CP3 — Phân tích](docs/CP3-Analyze.md): phân tích nhiều mẫu timing, lỗi suy
  diễn và giới hạn M2.
- [CP4 — Đánh giá](docs/CP4-Evaluate.md): đánh giá reference defense đã ship
  trong `defense/`.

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
- Only the noVNC HTTP viewer at `127.0.0.1:3001` is published to the host.
- Raw VNC stays inside the browser container.

## Defense overlay (CP4)

Keep the attacker choreography unchanged, then run the defense copy of the
victim service:

```bash
docker compose -f docker-compose.yml -f docker-compose.secure.yml up --build
```

The overlay builds the shipped `defense/` reference in place of the `victim`
service. It does not modify `victim/`, add a service, or publish another port.
Defense routes every valid role to the common `auth.victim.test/dashboard`
destination and authorizes the role server-side from an opaque session.

## Test

```bash
npm test
docker compose config
```

Fixture startup and static contract tests are not the same as exploit
reproduction. Lab08 remains M2: the docs/source contracts are checked
automatically, while the Chromium timing oracle is version-sensitive manual
evidence.

## Browser version

`docker-compose.yml` pins the browser image by tag and immutable digest. The
lab targets Chromium M138 because this redirect-host exercise is a
version-sensitive Chromium experiment; do not replace the image without
rerunning the experiment. Confirm the running version with:

```bash
docker exec lab08-browser chromium --version
```

If the noVNC canvas is blank after startup, reload the viewer URL once. If it
stays blank, restart only the browser service:

```bash
docker compose restart browser
```
