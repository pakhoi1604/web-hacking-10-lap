#!/bin/sh
# Boot order: Xvnc -> openbox -> pinned Chromium M138 -> websockify/noVNC.
set -eu

START_URL="${START_URL:-http://auth.victim.test/lab}"
GEOMETRY="${GEOMETRY:-1600x900}"
BROWSER_BIN="${BROWSER_BIN:-/usr/bin/chromium}"
export DISPLAY=:0

version="$("$BROWSER_BIN" --version)"
case "$version" in
  *"Chromium 138.0.7204.168"*) ;;
  *)
    echo "[start] unexpected browser version: $version" >&2
    exit 1
    ;;
esac

rm -f /tmp/.X0-lock 2>/dev/null || true
rm -f /tmp/.X11-unix/X0 2>/dev/null || true

Xvnc :0 -geometry "$GEOMETRY" -depth 24 -rfbport 5900 \
  -SecurityTypes None -localhost -AlwaysShared -desktop lab08 &

i=0
while [ ! -S /tmp/.X11-unix/X0 ]; do
  i=$((i + 1))
  [ "$i" -gt 100 ] && { echo "[start] Xvnc did not come up" >&2; exit 1; }
  sleep 0.1
done

openbox &

(
  set +e
  while true; do
    "$BROWSER_BIN" \
      --no-sandbox \
      --disable-gpu \
      --user-data-dir=/tmp/lab08-chromium-profile \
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

exec websockify --web=/usr/share/novnc 6080 localhost:5900
