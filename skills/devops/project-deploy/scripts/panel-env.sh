#!/usr/bin/env bash
# Usage: panel-env.sh [--dry-run] [--clipboard] [--restart] <manifest>   (API mode needs env HOSTINGER_API_TOKEN)
# Manifest: one line per variable, "NAME source"; '#' comments and blank lines ignored.
#   source: prompt | clipboard | file:<path> | b64file:<path> (file base64-encoded on one line) | generate:<bytes> | literal:<value>
#   @site <username> <domain>              target Node.js site
#   @check mtls <cert-var> <key-var> <ca-file-or-var>   run mtls-check.sh on those values before sending
# The API replace is a FULL replace: the manifest must list every variable the site needs.
set -euo pipefail
umask 077

API_BASE="https://developers.hostinger.com"
SELF_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
NAMES=() SRCS=() CHECKS=()
SITE_USER="" SITE_DOMAIN=""
WORK="" CLIP_USED=0

die() { echo "ERROR: $*" >&2; exit 1; }

cleanup() {
  [ -z "$WORK" ] || rm -rf "$WORK"
  [ "$CLIP_USED" = 0 ] || clip_set "" 2>/dev/null || true
}

clip_tool() {
  if command -v clip.exe >/dev/null 2>&1; then echo clip.exe
  elif command -v pbcopy >/dev/null 2>&1; then echo pbcopy
  elif command -v wl-copy >/dev/null 2>&1; then echo wl-copy
  elif command -v xclip >/dev/null 2>&1; then echo xclip
  fi
}

clip_set() {
  [ -z "$1" ] || CLIP_USED=1
  case "$(clip_tool)" in
    clip.exe) printf '%s' "$1" | clip.exe ;;
    pbcopy) printf '%s' "$1" | pbcopy ;;
    wl-copy) printf '%s' "$1" | wl-copy ;;
    xclip) printf '%s' "$1" | xclip -selection clipboard ;;
    *) return 1 ;;
  esac
}

clip_get() {
  case "$(clip_tool)" in
    clip.exe) powershell.exe -NoProfile -Command Get-Clipboard -Raw | tr -d '\r' ;;
    pbcopy) pbpaste ;;
    wl-copy) wl-paste ;;
    xclip) xclip -selection clipboard -o ;;
    *) die "no clipboard tool found (clip.exe, pbcopy, wl-copy, xclip)" ;;
  esac
}

pause() { read -r -p "$1" _ || true; }

parse_manifest() {
  local file=$1 line kind a b c name src n
  [ -f "$file" ] || die "manifest not found: $file"
  NAMES=() SRCS=() CHECKS=() SITE_USER="" SITE_DOMAIN=""
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line#"${line%%[![:space:]]*}"}
    line=${line%"${line##*[![:space:]]}"}
    case "$line" in
      ""|"#"*) continue ;;
      "@site "*) read -r _ SITE_USER SITE_DOMAIN <<<"$line"; continue ;;
      "@check "*)
        read -r _ kind a b c <<<"$line"
        [ "$kind" = mtls ] && [ -n "$c" ] || die "bad @check line: $line"
        CHECKS+=("$a $b $c"); continue ;;
    esac
    name=${line%%[[:space:]]*}
    src=${line#"$name"}
    src=${src#"${src%%[![:space:]]*}"}
    [[ "$name" =~ ^[A-Z_][A-Z0-9_]*$ ]] || die "invalid variable name: $name"
    [[ "$src" =~ ^(prompt|clipboard|file:.+|b64file:.+|generate:[0-9]+|literal:.+)$ ]] || die "invalid source for $name: $src"
    for n in ${NAMES[@]+"${NAMES[@]}"}; do [ "$n" != "$name" ] || die "duplicate variable: $name"; done
    NAMES+=("$name")
    SRCS+=("$src")
  done <"$file"
  [ "${#NAMES[@]}" -gt 0 ] || die "manifest lists no variables"
}

api() {
  local method=$1 path=$2 data=${3:-} out code
  out="$WORK/api.out"
  code=$(curl -sS -m 60 -o "$out" -w '%{http_code}' -X "$method" -H "@$WORK/headers" \
    ${data:+--data "@$data"} "$API_BASE/api/hosting/v1/accounts/$SITE_USER/websites/$SITE_DOMAIN/$path") || die "request failed: $method $path"
  case "$code" in
    2??) cat "$out" ;;
    *) die "$method $path returned $code" ;;
  esac
}

ENV_PATH="nodejs/builds/settings/env"

list_names() {
  api GET "$ENV_PATH" | jq -r '[.. | objects | select(has("key")) | .key] | .[]' | tr -d '\r' | sort -u
}

print_plan() {
  local current=$1 wanted=$2
  echo "Plan for $SITE_USER / $SITE_DOMAIN"
  echo "  ADD (new):"; comm -13 "$current" "$wanted" | sed 's/^/    + /'
  echo "  KEEP (listed in the manifest, value replaced):"; comm -12 "$current" "$wanted" | sed 's/^/    = /'
  echo "  DELETE (on the site, missing from the manifest):"; comm -23 "$current" "$wanted" | sed 's/^/    - /'
  echo "Values come back masked, so unlisted variables cannot be preserved: the manifest must list every variable."
}

resolve_value() {
  local name=$1 src=$2 out=$3 v
  case "$src" in
    prompt)
      read -r -s -p "$name (hidden): " v; echo >&2
      printf '%s' "$v" >"$out" ;;
    clipboard)
      pause "Copy the value of $name to the clipboard, then press Enter: "
      clip_get >"$out"
      clip_set "" 2>/dev/null || true ;;
    file:*) cp "${src#file:}" "$out" || die "cannot read ${src#file:} for $name" ;;
    b64file:*) openssl base64 -A -in "${src#b64file:}" | tr -d '\r' >"$out" || die "cannot read ${src#b64file:} for $name" ;;
    generate:*)
      openssl rand -base64 "${src#generate:}" | tr -d '\r\n' >"$out"
      if clip_set "$(cat "$out")" 2>/dev/null; then
        pause "$name generated and placed on the clipboard. Store it in the password manager, then press Enter: "
      else
        echo "$name generated: $(cat "$out")"
        pause "Store it in the password manager, then press Enter: "
      fi ;;
    literal:*) printf '%s' "${src#literal:}" >"$out" ;;
  esac
  [ -s "$out" ] || die "$name resolved to an empty value"
  [ "$(wc -c <"$out")" -le 8192 ] || die "$name is longer than 8192 characters"
}

resolve_all() {
  local i
  mkdir -p "$WORK/vals"
  for i in "${!NAMES[@]}"; do resolve_value "${NAMES[$i]}" "${SRCS[$i]}" "$WORK/vals/${NAMES[$i]}"; done
}

var_file() {
  local i
  for i in "${!NAMES[@]}"; do
    [ "${NAMES[$i]}" = "$1" ] && [[ "${SRCS[$i]}" == b64file:* ]] && { echo "${SRCS[$i]#b64file:}"; return; }
  done
  if [ -f "$WORK/vals/$1" ]; then echo "$WORK/vals/$1"; elif [ -f "$1" ]; then echo "$1"; else die "@check: '$1' is neither a manifest variable nor a file"; fi
}

run_checks() {
  local spec cert key ca
  for spec in ${CHECKS[@]+"${CHECKS[@]}"}; do
    read -r cert key ca <<<"$spec"
    "$SELF_DIR/mtls-check.sh" --cert "$(var_file "$cert")" --key "$(var_file "$key")" --client-ca "$(var_file "$ca")" || die "mtls check failed"
  done
}

build_body() {
  local name
  for name in "${NAMES[@]}"; do
    jq -n --arg k "$name" --rawfile v "$WORK/vals/$name" '{key:$k,value:$v}'
  done | jq -s '{env_vars:.}'
}

via_clipboard() {
  local i total=${#NAMES[@]} resp
  [ -n "$(clip_tool)" ] || die "no clipboard tool found (clip.exe, pbcopy, wl-copy, xclip)"
  resolve_all
  run_checks
  for i in "${!NAMES[@]}"; do
    clip_set "$(cat "$WORK/vals/${NAMES[$i]}")"
    echo "[$((i + 1))/$total] ${NAMES[$i]} is on the clipboard. Paste it into the panel and save."
    read -r -p "Type ok + Enter once saved: " resp
    [ "$resp" = ok ] || die "stopped at ${NAMES[$i]}"
  done
}

via_api() {
  local dry=$1 restart=$2 resp
  [ -n "${HOSTINGER_API_TOKEN:-}" ] || die "HOSTINGER_API_TOKEN is not set"
  [ -n "$SITE_USER" ] && [ -n "$SITE_DOMAIN" ] || die "manifest needs an '@site <username> <domain>' line"
  command -v jq >/dev/null || die "jq not found"
  printf 'Authorization: Bearer %s\nContent-Type: application/json\n' "$HOSTINGER_API_TOKEN" >"$WORK/headers"
  list_names >"$WORK/current"
  printf '%s\n' "${NAMES[@]}" | sort -u >"$WORK/wanted"
  print_plan "$WORK/current" "$WORK/wanted"
  [ "$dry" = 1 ] && exit 0
  read -r -p "Type yes to replace the site's variables: " resp
  [ "$resp" = yes ] || die "not confirmed"
  resolve_all
  run_checks
  build_body >"$WORK/body.json"
  api PUT "$ENV_PATH" "$WORK/body.json" >/dev/null
  list_names >"$WORK/after"
  cmp -s "$WORK/after" "$WORK/wanted" || die "variable names on the site differ from the manifest after the update"
  echo "ok: ${#NAMES[@]} variables set and verified by name (values are masked by the API)"
  if [ "$restart" = 1 ]; then api POST "nodejs/server/restart" >/dev/null; echo "ok: restart requested"; fi
}

main() {
  local dry=0 clipboard=0 restart=0 manifest=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --dry-run) dry=1 ;;
      --clipboard) clipboard=1 ;;
      --restart) restart=1 ;;
      -*) die "unknown flag: $1" ;;
      *) manifest=$1 ;;
    esac
    shift
  done
  [ -n "$manifest" ] || die "usage: panel-env.sh [--dry-run] [--clipboard] [--restart] <manifest>"
  WORK=$(mktemp -d)
  trap cleanup EXIT
  parse_manifest "$manifest"
  if [ "$clipboard" = 1 ]; then via_clipboard; else via_api "$dry" "$restart"; fi
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then main "$@"; fi
