#!/usr/bin/env bash
# Usage: mtls-check.sh --cert <pem> --key <pem> --client-ca <pem> [--server-ca <pem> --url <postgres-url>]
set -euo pipefail
umask 077

CERT="" KEY="" CLIENT_CA="" SERVER_CA="" URL=""
die() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "ok: $*"; }

while [ $# -gt 0 ]; do
  case "$1" in
    --cert) CERT=${2:?}; shift 2 ;;
    --key) KEY=${2:?}; shift 2 ;;
    --client-ca) CLIENT_CA=${2:?}; shift 2 ;;
    --server-ca) SERVER_CA=${2:?}; shift 2 ;;
    --url) URL=${2:?}; shift 2 ;;
    *) die "unknown argument: $1" ;;
  esac
done

[ -n "$CERT" ] && [ -n "$KEY" ] && [ -n "$CLIENT_CA" ] || die "usage: mtls-check.sh --cert <pem> --key <pem> --client-ca <pem> [--server-ca <pem> --url <postgres-url>]"
[ -z "$URL" ] || [ -n "$SERVER_CA" ] || die "--url needs --server-ca"
command -v openssl >/dev/null || die "openssl not found"
for f in "$CERT" "$KEY" "$CLIENT_CA" ${SERVER_CA:+"$SERVER_CA"}; do [ -s "$f" ] || die "file missing or empty: $f"; done

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

openssl x509 -in "$CERT" -noout -checkend 0 >/dev/null 2>&1 || die "certificate expired or unreadable: $CERT"
subject=$(openssl x509 -in "$CERT" -noout -subject)
ok "certificate valid until $(openssl x509 -in "$CERT" -noout -enddate | cut -d= -f2), $subject"

openssl verify -CAfile "$CLIENT_CA" "$CERT" >/dev/null 2>&1 || die "certificate is not signed by the given client CA"
ok "certificate verifies against the client CA"

if grep -qE "ENCRYPTED PRIVATE KEY|Proc-Type: 4,ENCRYPTED" "$KEY"; then
  read -r -s -p "Key passphrase (hidden): " KEY_PASS; echo >&2
  KEY_PASS="$KEY_PASS" openssl pkey -in "$KEY" -passin env:KEY_PASS -out "$WORK/key.pem" 2>/dev/null || die "key does not decrypt: wrong passphrase"
  unset KEY_PASS
  ok "key decrypted"
else
  openssl pkey -in "$KEY" -out "$WORK/key.pem" 2>/dev/null || die "key is not a readable private key"
  ok "key readable, not encrypted"
fi

cert_pub=$(openssl x509 -in "$CERT" -noout -pubkey | openssl sha256)
key_pub=$(openssl pkey -in "$WORK/key.pem" -pubout | openssl sha256)
[ "$cert_pub" = "$key_pub" ] || die "key does not match the certificate"
ok "key matches the certificate"

if [ -n "$URL" ]; then
  command -v psql >/dev/null || die "psql not found"
  p() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else printf '%s' "$1"; fi; }
  who=$(PGCONNECT_TIMEOUT=10 PGSSLMODE=verify-full PGSSLROOTCERT=$(p "$SERVER_CA") PGSSLCERT=$(p "$CERT") PGSSLKEY=$(p "$WORK/key.pem") \
    psql -X -A -t "$URL" -c "select current_user" 2>&1) || die "psql verify-full failed: $who"
  ok "connected with verify-full as $who"
fi
