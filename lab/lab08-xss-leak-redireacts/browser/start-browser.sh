#!/usr/bin/env bash
set -euo pipefail

export DISPLAY=:99
export HOME=/tmp/lab08-browser-home
mkdir -p "$HOME"

if [ -f /certs/lab08-ca.crt ]; then
  cp /certs/lab08-ca.crt /usr/local/share/ca-certificates/lab08-ca.crt
  update-ca-certificates

  mkdir -p "$HOME/.pki/nssdb"
  certutil -N -d "sql:$HOME/.pki/nssdb" --empty-password >/tmp/lab08-certutil-init.log 2>&1 || true
  certutil -D -d "sql:$HOME/.pki/nssdb" -n "lab08-local-ca" >/tmp/lab08-certutil-delete.log 2>&1 || true
  certutil -A -d "sql:$HOME/.pki/nssdb" -n "lab08-local-ca" -t "C,," -i /certs/lab08-ca.crt
fi

Xvfb "$DISPLAY" -screen 0 1440x900x24 -nolisten tcp &
openbox >/tmp/lab08-openbox.log 2>&1 &
x11vnc -display "$DISPLAY" -forever -shared -nopw -rfbport 5900 >/tmp/lab08-x11vnc.log 2>&1 &

NOVNC_WEB=/tmp/lab08-novnc-web
mkdir -p "$NOVNC_WEB"
cp -a /usr/share/novnc/. "$NOVNC_WEB"/
printf '%s\n' \
  '<!doctype html>' \
  '<meta charset="utf-8">' \
  '<meta http-equiv="refresh" content="0; url=/vnc.html?host=127.0.0.1&port=6080&autoconnect=1&resize=scale">' \
  '<title>Lab08 noVNC</title>' \
  '<a href="/vnc.html?host=127.0.0.1&port=6080&autoconnect=1&resize=scale">Open Lab08 noVNC</a>' \
  > "$NOVNC_WEB/index.html"
websockify --web="$NOVNC_WEB" 0.0.0.0:6080 localhost:5900 >/tmp/lab08-novnc.log 2>&1 &

socat TCP-LISTEN:9222,fork,reuseaddr,bind=0.0.0.0 TCP:127.0.0.1:9223 >/tmp/lab08-cdp-forward.log 2>&1 &

CHROME_BIN="$(node -e 'const { chromium } = require("playwright"); process.stdout.write(chromium.executablePath());' 2>/tmp/lab08-chrome-path.log || true)"

if [ ! -x "$CHROME_BIN" ]; then
  CHROME_BIN="$(find /ms-playwright -type f \( -path '*/chrome-linux/chrome' -o -path '*/chrome-linux64/chrome' -o -name chrome \) 2>/dev/null | sort | tail -n 1)"
fi

if [ ! -x "$CHROME_BIN" ]; then
  CHROME_BIN="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
fi

if [ -z "$CHROME_BIN" ] || [ ! -x "$CHROME_BIN" ]; then
  echo "Could not locate a Chromium executable." >&2
  echo "Playwright path lookup log:" >&2
  cat /tmp/lab08-chrome-path.log >&2 || true
  echo "Known browser-like files under /ms-playwright:" >&2
  find /ms-playwright -maxdepth 5 -type f 2>/dev/null | sort | sed -n '1,80p' >&2 || true
  exit 127
fi

echo "Launching Chromium from $CHROME_BIN"

exec "$CHROME_BIN" \
  --no-sandbox \
  --disable-dev-shm-usage \
  --disable-popup-blocking \
  --disable-background-networking \
  --disable-component-update \
  --disable-gpu \
  --disable-quic \
  --disable-sync \
  --user-data-dir="$HOME/profile" \
  --remote-debugging-address=127.0.0.1 \
  --remote-debugging-port=9223 \
  --remote-allow-origins='*' \
  --window-size=1360,820 \
  --new-window \
  https://auth.victim.test/ \
  https://attacker.test/
