#!/usr/bin/env sh
set -eu

until [ -f /etc/lab08-certs/connection-pool.crt ] && [ -f /etc/lab08-certs/connection-pool.key ]; do
  echo "waiting for lab08 TLS certificates"
  sleep 1
done

exec nginx -g "daemon off;"
