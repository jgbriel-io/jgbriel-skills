#!/usr/bin/env bash
# Usage: S3_ENDPOINT=<url> S3_ACCESS_KEY_ID=<id> S3_SECRET_ACCESS_KEY=<secret> S3_BUCKET=<bucket> [S3_PUBLIC_URL=<url>] [S3_FORBIDDEN_BUCKET=<bucket>] [S3_REGION=auto] s3-scope-check.sh
set -euo pipefail

: "${S3_ENDPOINT:?set S3_ENDPOINT}" "${S3_ACCESS_KEY_ID:?set S3_ACCESS_KEY_ID}" "${S3_SECRET_ACCESS_KEY:?set S3_SECRET_ACCESS_KEY}" "${S3_BUCKET:?set S3_BUCKET}"
REGION=${S3_REGION:-auto}
ENDPOINT=${S3_ENDPOINT%/}
KEY="scope-check/$(date +%s)-$RANDOM.txt"
BODY="scope check $(openssl rand -hex 8)"
FAILED=0

pass() { echo "ok: $*"; }
fail() { echo "FAIL: $*"; FAILED=1; }
s3() { curl -s -m 20 --aws-sigv4 "aws:amz:${REGION}:s3" --user "${S3_ACCESS_KEY_ID}:${S3_SECRET_ACCESS_KEY}" "$@"; }
code() { s3 -o /dev/null -w '%{http_code}' "$@"; }

c=$(printf '%s' "$BODY" | code -X PUT -H "content-type: text/plain" --data-binary @- "$ENDPOINT/$S3_BUCKET/$KEY")
[ "$c" = 200 ] && pass "write to $S3_BUCKET" || fail "write to $S3_BUCKET returned $c"

got=$(s3 "$ENDPOINT/$S3_BUCKET/$KEY" || true)
[ "$got" = "$BODY" ] && pass "read back through the API" || fail "API read did not return the object"

if [ -n "${S3_PUBLIC_URL:-}" ]; then
  got=""
  for _ in 1 2 3 4 5; do
    got=$(curl -s -m 15 "${S3_PUBLIC_URL%/}/$KEY" || true)
    [ "$got" = "$BODY" ] && break
    sleep 2
  done
  [ "$got" = "$BODY" ] && pass "served through $S3_PUBLIC_URL" || fail "$S3_PUBLIC_URL did not serve the object"
fi

c=$(code -X DELETE "$ENDPOINT/$S3_BUCKET/$KEY")
{ [ "$c" = 204 ] || [ "$c" = 200 ]; } && pass "delete" || fail "delete returned $c, remove $KEY by hand"
c=$(code -I "$ENDPOINT/$S3_BUCKET/$KEY")
[ "$c" = 404 ] && pass "object gone after delete" || fail "HEAD after delete returned $c"

if [ -n "${S3_FORBIDDEN_BUCKET:-}" ]; then
  c=$(printf 'x' | code -X PUT -H "content-type: text/plain" --data-binary @- "$ENDPOINT/$S3_FORBIDDEN_BUCKET/$KEY")
  if [ "$c" = 403 ]; then
    pass "write to $S3_FORBIDDEN_BUCKET refused (403)"
  else
    fail "write to $S3_FORBIDDEN_BUCKET returned $c, expected 403"
    [ "$c" = 200 ] && code -X DELETE "$ENDPOINT/$S3_FORBIDDEN_BUCKET/$KEY" >/dev/null
  fi
fi

exit "$FAILED"
