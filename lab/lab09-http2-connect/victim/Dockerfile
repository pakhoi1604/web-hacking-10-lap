# victim proxy: Envoy pinned by digest, insecure CONNECT config baked in.
# curl is added ONLY so the container can self-report admin /ready = LIVE as a
# Docker healthcheck (it is not part of the vulnerability surface).
FROM envoyproxy/envoy:v1.34.1@sha256:007da57c2c328a90bd4e6d99b70bd899132f1b4a9426ccafe25437cf84a60c14

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY envoy.insecure.yaml /etc/envoy/envoy.insecure.yaml

# 10000 = h2c CONNECT listener (edge). 9901 = admin (loopback only).
EXPOSE 10000
CMD ["envoy", "-c", "/etc/envoy/envoy.insecure.yaml"]
