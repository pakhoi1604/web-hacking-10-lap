#!/usr/bin/env bash
set -euo pipefail

for _ in $(seq 1 60); do
  if [ -f /certs/lab08-ca.crt ]; then
    break
  fi
  sleep 1
done

if [ ! -f /certs/lab08-ca.crt ]; then
  echo "Lab08 CA certificate was not generated in time." >&2
  exit 1
fi

cp /certs/lab08-ca.crt /usr/local/share/ca-certificates/lab08-ca.crt
update-ca-certificates

mkdir -p /root/.pki/nssdb
certutil -N -d "sql:/root/.pki/nssdb" --empty-password >/tmp/lab08-runner-certutil-init.log 2>&1 || true
certutil -D -d "sql:/root/.pki/nssdb" -n "lab08-local-ca" >/tmp/lab08-runner-certutil-delete.log 2>&1 || true
certutil -A -d "sql:/root/.pki/nssdb" -n "lab08-local-ca" -t "C,," -i /certs/lab08-ca.crt

exec node /work/runner.js
