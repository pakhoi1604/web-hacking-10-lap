#!/usr/bin/env sh
set -eu

cd /certs

if [ ! -f lab08-ca.crt ] || [ ! -f lab08-ca.key ]; then
  openssl genrsa -out lab08-ca.key 2048
  openssl req -x509 -new -nodes -key lab08-ca.key -sha256 -days 7 \
    -subj "/CN=Lab08 Local CA" \
    -out lab08-ca.crt

fi

if [ ! -f server.crt ] || [ ! -f server.key ]; then
  openssl genrsa -out server.key 2048
  cat > server.cnf <<'EOF'
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
req_extensions = req_ext

[dn]
CN = victim.lab08.test

[req_ext]
subjectAltName = @alt_names

[alt_names]
DNS.1 = victim.lab08.test
DNS.2 = attacker.evil.test
DNS.3 = attacker.lab08.test
DNS.4 = guest.lab08.test
DNS.5 = user.lab08.test
DNS.6 = admin.lab08.test
DNS.7 = landing.lab08.test
EOF

  openssl req -new -key server.key -out server.csr -config server.cnf
  openssl x509 -req -in server.csr -CA lab08-ca.crt -CAkey lab08-ca.key \
    -CAcreateserial -out server.crt -days 7 -sha256 \
    -extensions req_ext -extfile server.cnf
fi

if [ ! -f connection-pool.crt ] || [ ! -f connection-pool.key ]; then
  openssl genrsa -out connection-pool.key 2048
  cat > connection-pool.cnf <<'EOF'
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
req_extensions = req_ext

[dn]
CN = auth.victim.test

[req_ext]
subjectAltName = @alt_names

[alt_names]
DNS.1 = attacker.test
DNS.2 = attacker.evil.test
DNS.3 = attacker.lab08.test
DNS.4 = victim.lab08.test
DNS.5 = guest.lab08.test
DNS.6 = user.lab08.test
DNS.7 = admin.lab08.test
DNS.8 = landing.lab08.test
DNS.9 = auth.victim.test
DNS.10 = *.victim.test
DNS.11 = *.pool.attacker.test
EOF

  openssl req -new -key connection-pool.key -out connection-pool.csr -config connection-pool.cnf
  openssl x509 -req -in connection-pool.csr -CA lab08-ca.crt -CAkey lab08-ca.key \
    -CAcreateserial -out connection-pool.crt -days 7 -sha256 \
    -extensions req_ext -extfile connection-pool.cnf
fi

chmod 0644 lab08-ca.crt server.crt connection-pool.crt
chmod 0600 lab08-ca.key server.key connection-pool.key

tail -f /dev/null
