# Cross-browser GUI viewer for lab06.
#
# Replaces the Selkies image (linuxserver/chromium), whose WebRTC/H264 +
# WebCodecs pipeline renders a black screen in Chrome/Chromium. noVNC paints a
# VNC framebuffer onto a plain 2D canvas in JS, so it works in every browser
# (Chrome, Chromium, Firefox, Safari) with no GPU video-decode dependency.
#
# Chromium runs headless-in-Xvfb; x11vnc exports the display; websockify serves
# the bundled noVNC web client on :6080. This is the GUI viewer only and is NOT
# the reproducibility "determinism knob" (that is the Puppeteer bot), so an
# apt-pinned Chromium here is acceptable. Base image pinned by digest.
FROM debian:bookworm-slim@sha256:abd67ffcfa541b485a3dff59865ab629aa048a6c613e639d36e7456b0b229241

ENV DEBIAN_FRONTEND=noninteractive

# chromium: the in-container browser the student drives
# tigervnc-standalone-server: Xvnc = X server + VNC + RandR remote-resize, so
#   noVNC resize=remote resizes the desktop to the browser (no black bars).
# openbox: minimal WM. websockify/novnc: WebSocket bridge + browser VNC client.
# dbus-x11/tini/ca-certificates/fonts-liberation: runtime plumbing + fonts
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      tigervnc-standalone-server \
      tigervnc-common \
      openbox \
      websockify \
      novnc \
      dbus-x11 \
      tini \
      ca-certificates \
      fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

# Some Debian novnc builds ship vnc.html but no index.html; make "/" land on it.
RUN if [ -f /usr/share/novnc/vnc.html ] && [ ! -e /usr/share/novnc/index.html ]; then \
      ln -s /usr/share/novnc/vnc.html /usr/share/novnc/index.html; \
    fi

# Auto-opened page and initial desktop geometry (WxH; noVNC resize=remote then
# adjusts it to the browser). Overridable from compose.
ENV START_URL=http://bot.test:1337/ \
    GEOMETRY=1600x900

COPY openbox-rc.xml /etc/xdg/openbox/rc.xml
COPY start.sh /usr/local/bin/start.sh
RUN chmod +x /usr/local/bin/start.sh

EXPOSE 6080
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/start.sh"]
