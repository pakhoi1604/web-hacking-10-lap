#!/bin/sh
# Boot order: Xvnc (X server + VNC + RandR) -> WM -> Chromium -> websockify (PID 1).
set -eu

START_URL="${START_URL:-http://bot.test:1337/}"
GEOMETRY="${GEOMETRY:-1600x900}"
export DISPLAY=:0

# Clear stale X locks so container restarts are clean.
rm -f /tmp/.X0-lock 2>/dev/null || true
rm -f /tmp/.X11-unix/X0 2>/dev/null || true

# TigerVNC Xvnc is the X server AND the VNC server in one, with RandR support so
# noVNC's resize=remote can resize the desktop to the browser (no black bars).
# SecurityTypes None + localhost: no auth, bound to loopback; websockify is the
# only public surface.
Xvnc :0 -geometry "$GEOMETRY" -depth 24 -rfbport 5900 \
  -SecurityTypes None -localhost -AlwaysShared -desktop lab06 &

# Wait for the X socket before starting clients.
i=0
while [ ! -S /tmp/.X11-unix/X0 ]; do
  i=$((i + 1))
  [ "$i" -gt 100 ] && { echo "[start] Xvnc did not come up" >&2; exit 1; }
  sleep 0.1
done

# Minimal window manager so Chromium gets a maximized, decorated window.
openbox &

# In-container browser. --no-sandbox is required (unprivileged container, no
# user namespaces); --disable-gpu avoids GPU probes on the virtual display. The
# .test names resolve via the CoreDNS server wired in docker-compose.yml.
# Supervise it: relaunch on crash so the desktop never silently goes blank
# (websockify is PID 1 and would otherwise keep the container up over a dead tab).
(
  # Local to this subshell: without it, inherited `set -e` would kill the loop
  # the moment Chromium exits non-zero (e.g. crash/kill), defeating the restart.
  set +e
  while true; do
    chromium \
      --no-sandbox \
      --disable-gpu \
      --user-data-dir=/tmp/lab06-chromium-profile \
      --no-first-run \
      --no-default-browser-check \
      --disable-session-crashed-bubble \
      --disable-quic \
      --disable-background-networking \
      --disable-component-update \
      --start-maximized \
      --window-position=0,0 \
      --new-window "$START_URL"
    echo "[start] chromium exited; relaunching in 1s" >&2
    sleep 1
  done
) &

# websockify connects to :5900 lazily (only when a browser client attaches).
# Hand PID 1 to it so the container stays alive.
exec websockify --web=/usr/share/novnc 6080 localhost:5900
