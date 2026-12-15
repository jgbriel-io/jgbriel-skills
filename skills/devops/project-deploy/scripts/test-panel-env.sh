#!/usr/bin/env bash
# Usage: test-panel-env.sh   (offline: parses a manifest, stubs the API, asserts the plan and the PUT body)
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$HERE/panel-env.sh"
T=$(mktemp -d)
WORK=$T
trap 'rm -rf "$T"' EXIT
FAILS=0

eq() { if [ "$2" = "$3" ]; then echo "ok: $1"; else echo "FAIL: $1: expected [$3] got [$2]"; FAILS=1; fi; }

printf 'FROM_FILE_VALUE' >"$T/secret.txt"
cat >"$T/manifest" <<M
# sample
@site u123456789 example.com
@check mtls CERT KEY CA

NODE_ENV literal:production
FROM_FILE file:$T/secret.txt
GEN generate:8
CERT file:$T/secret.txt
KEY file:$T/secret.txt
CA file:$T/secret.txt
ASK prompt
PASTE clipboard
M

parse_manifest "$T/manifest"
eq "site user" "$SITE_USER" u123456789
eq "site domain" "$SITE_DOMAIN" example.com
eq "variable count" "${#NAMES[@]}" 8
eq "check count" "${#CHECKS[@]}" 1

api() { printf '{"env_vars":[{"key":"NODE_ENV","value":"********"},{"key":"OLD_ONE","value":"********"},{"key":"GEN","value":"********"}]}'; }
list_names >"$T/current"
printf '%s\n' "${NAMES[@]}" | sort -u >"$T/wanted"
plan=$(print_plan "$T/current" "$T/wanted")
eq "add set" "$(comm -13 "$T/current" "$T/wanted" | tr '\n' ' ')" "ASK CA CERT FROM_FILE KEY PASTE "
eq "keep set" "$(comm -12 "$T/current" "$T/wanted" | tr '\n' ' ')" "GEN NODE_ENV "
eq "delete set" "$(comm -23 "$T/current" "$T/wanted" | tr '\n' ' ')" "OLD_ONE "
eq "plan warns about unlisted" "$(grep -c 'must list every variable' <<<"$plan")" 1

mkdir -p "$T/vals"
for i in 0 1 2 3 4 5; do resolve_value "${NAMES[$i]}" "${SRCS[$i]}" "$T/vals/${NAMES[$i]}" </dev/null >/dev/null; done
eq "literal" "$(cat "$T/vals/NODE_ENV")" production
eq "file" "$(cat "$T/vals/FROM_FILE")" FROM_FILE_VALUE
eq "generate length" "$(wc -c <"$T/vals/GEN" | tr -d ' ')" 12
NAMES=(NODE_ENV FROM_FILE)
body=$(build_body)
eq "body keys" "$(jq -r '[.env_vars[].key]|join(",")' <<<"$body")" NODE_ENV,FROM_FILE
eq "body value" "$(jq -r '.env_vars[1].value' <<<"$body")" FROM_FILE_VALUE

resolve_value B64 "b64file:$T/secret.txt" "$T/vals/B64"
eq "b64file" "$(cat "$T/vals/B64")" "$(printf FROM_FILE_VALUE | openssl base64 -A)"

printf 'bad-name prompt\n' >"$T/bad"
eq "invalid name rejected" "$( (parse_manifest "$T/bad") 2>&1 | grep -c 'invalid variable name')" 1
printf 'A literal:x\nA literal:y\n' >"$T/dup"
eq "duplicate rejected" "$( (parse_manifest "$T/dup") 2>&1 | grep -c duplicate)" 1

exit "$FAILS"
