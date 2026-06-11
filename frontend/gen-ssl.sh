#!/bin/sh
# Genera un certificato self-signed al primo avvio (eseguito da /docker-entrypoint.d).
set -e
DIR=/etc/nginx/ssl
mkdir -p "$DIR"
if [ ! -f "$DIR/cert.pem" ]; then
  HOST="${SSL_HOST:-192.168.1.168}"
  case "$HOST" in
    *[!0-9.]*) SAN="DNS:$HOST,DNS:localhost,IP:127.0.0.1" ;;  # hostname
    *)         SAN="IP:$HOST,DNS:localhost,IP:127.0.0.1" ;;   # indirizzo IP
  esac
  echo "Genero certificato self-signed per $HOST ($SAN)"
  openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
    -keyout "$DIR/key.pem" -out "$DIR/cert.pem" \
    -subj "/CN=$HOST" -addext "subjectAltName=$SAN"
fi
