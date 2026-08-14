#!/bin/sh
# Boot order matters: Xvfb -> WM -> Chromium -> x11vnc -> websockify (PID 1).
set -eu

START_URL="${START_URL:-http://bot.test:1337/}"
GEOMETRY="${GEOMETRY:-1600x900x24}"
export DISPLAY=:0

# Clear stale X locks so restarts of the container are clean.
rm -f /tmp/.X0-lock 2>/dev/null || true
rm -f /tmp/.X11-unix/X0 2>/dev/null || true

# Virtual display. RANDR lets noVNC's remote-resize work if enabled later.
Xvfb :0 -screen 0 "$GEOMETRY" -ac +extension RANDR -nolisten tcp &

# Wait for the X socket before starting clients.
i=0
while [ ! -S /tmp/.X11-unix/X0 ]; do
  i=$((i + 1))
  [ "$i" -gt 100 ] && { echo "[start] Xvfb did not come up" >&2; exit 1; }
  sleep 0.1
done

# Minimal window manager so Chromium gets a maximized, decorated window.
openbox &

# In-container browser. --no-sandbox is required (unprivileged container, no
# user namespaces); --disable-gpu avoids Xvfb GPU probes. The .test names
# resolve via the CoreDNS server wired in docker-compose.yml.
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

# Export the display over VNC (loopback only; websockify is the public surface).
x11vnc -display :0 -rfbport 5900 -localhost -forever -shared -nopw -quiet &

# websockify connects to :5900 lazily (only when a browser client attaches), by
# which time x11vnc is ready. Hand PID 1 to it so the container stays alive.
exec websockify --web=/usr/share/novnc 6080 localhost:5900
