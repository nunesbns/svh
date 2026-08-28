#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CERTS_DIR="${SCRIPT_DIR}"
HOSTS="${*:-172.16.1.80 127.0.0.1 localhost svh.local}"

echo "🔒 Generating SSL certificates for SVH API..."
echo "   Hosts: ${HOSTS}"

# Check for mkcert in PATH or ~/.local/bin
MKCERT_BIN=""
if command -v mkcert &> /dev/null; then
    MKCERT_BIN="mkcert"
elif [ -x "$HOME/.local/bin/mkcert" ]; then
    MKCERT_BIN="$HOME/.local/bin/mkcert"
fi

if [ -n "$MKCERT_BIN" ]; then
    echo "   Using mkcert (${MKCERT_BIN})..."
    "$MKCERT_BIN" -cert-file "${CERTS_DIR}/cert.pem" -key-file "${CERTS_DIR}/key.pem" ${HOSTS}
else
    echo "   mkcert not found. Falling back to OpenSSL self-signed certificate..."
    SAN_ENTRIES=""
    for host in ${HOSTS}; do
        if [[ $host =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            SAN_ENTRIES="${SAN_ENTRIES},IP:${host}"
        else
            SAN_ENTRIES="${SAN_ENTRIES},DNS:${host}"
        fi
    done
    SAN_ENTRIES="${SAN_ENTRIES#,}"

    openssl req -x509 -newkey rsa:2048 -nodes \
        -keyout "${CERTS_DIR}/key.pem" \
        -out "${CERTS_DIR}/cert.pem" \
        -days 3650 \
        -subj "/CN=SVH-Local-API" \
        -addext "subjectAltName=${SAN_ENTRIES}"
fi

chmod 644 "${CERTS_DIR}/cert.pem" "${CERTS_DIR}/key.pem" 2>/dev/null || true

echo "✅ Certificates created in ${CERTS_DIR}:"
echo "   - cert.pem"
echo "   - key.pem"
