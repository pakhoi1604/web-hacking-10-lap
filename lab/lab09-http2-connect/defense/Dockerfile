# lab09 defense proxy: PATCHED Envoy, hardened CONNECT config baked in.
#
# Pinned to v1.34.13 (>= the CVE-2026-26308 fix — the RBAC filter in <1.34.13 can
# be bypassed with duplicate headers, which would defeat config A's default-deny).
# A hardened proxy must also be a PATCHED proxy: do NOT reuse the victim's 1.34.1.
# curl is added ONLY for the admin /ready = LIVE healthcheck.
FROM envoyproxy/envoy:v1.34.13@sha256:a27ac382cb5f4d3bebb665a4f557a8e96266a724813e1b89a6fb0b31d4f63a39

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Both postures ship in the image; compose selects which one to run.
#   envoy.secure.yaml        = config A (RBAC default-deny; rich differential, default CMD)
#   envoy.secure-strict.yaml = config B (allow_connect:false; root-cause, recommended)
COPY envoy.secure.yaml /etc/envoy/envoy.secure.yaml
COPY envoy.secure-strict.yaml /etc/envoy/envoy.secure-strict.yaml

EXPOSE 10000
CMD ["envoy", "-c", "/etc/envoy/envoy.secure.yaml"]
