# noVNC GUI wrapper for Lab08.
#
# Chromium is inherited from this pinned LinuxServer base image. This wrapper
# installs only display/viewer plumbing so the Lab08 M138 runtime does not drift.
FROM linuxserver/chromium:version-cfb96b07@sha256:1de241edc4de970d4f0698e3407eedea65628d7222c291a098178f7185081207

USER root
ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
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

RUN chromium --version | grep -F "Chromium 138.0.7204.168"

RUN if [ -f /usr/share/novnc/vnc.html ] && [ ! -e /usr/share/novnc/index.html ]; then \
      ln -s /usr/share/novnc/vnc.html /usr/share/novnc/index.html; \
    fi

ENV START_URL=http://auth.victim.test/lab \
    GEOMETRY=1600x900

COPY openbox-rc.xml /etc/xdg/openbox/rc.xml
COPY start.sh /usr/local/bin/start.sh
RUN chmod +x /usr/local/bin/start.sh

EXPOSE 6080
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/start.sh"]
