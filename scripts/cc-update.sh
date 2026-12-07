#!/usr/bin/env bash
# cc-update: update everything Claude Code uses on this machine.
#   Claude Code CLI, every plugin marketplace, every plugin (user and project
#   scope), the local MCP servers that are installed (sonarqube image, serena,
#   codebase-memory) and ccstatusline. A tool that is not installed is skipped.
# Profiles that share one plugins dir (a symlinked ~/.claude/plugins) are all
# covered by one run; otherwise run once per CLAUDE_CONFIG_DIR.
# Usage: cc-update.sh [-n]    -n = print the commands without running them
set -uo pipefail

DRY=0; [ "${1:-}" = "-n" ] && DRY=1
P="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/plugins"
FAIL=()

run() {
  echo "+ $*"
  [ "$DRY" = 1 ] && return 0
  "$@" || FAIL+=("$*")
}

run_in() {
  local d=$1; shift
  echo "+ (cd $d) $*"
  [ "$DRY" = 1 ] && return 0
  (cd "$d" && "$@") || FAIL+=("$d: $*")
}

has() { command -v "$1" >/dev/null 2>&1; }

jq() { command jq "$@" | tr -d '\r'; }

versions() {
  jq -r '.plugins | to_entries[] | .key as $k | .value[]
    | "\($k)  \(.scope)  \(.projectPath // "-" | sub("^'"$HOME"'"; "~"))  \(.version)"' \
    "$P/installed_plugins.json" | sort
}

main() {
  local before; before=$(versions)

  echo "== Claude Code"
  run claude update

  echo "== Marketplaces"
  for mk in $(jq -r 'keys[]' "$P/known_marketplaces.json"); do
    run claude plugin marketplace update "$mk"
  done

  echo "== Plugins, user scope"
  for pl in $(jq -r '.plugins | to_entries[] | select(any(.value[]; .scope == "user")) | .key' \
      "$P/installed_plugins.json"); do
    run claude plugin update "$pl"
  done

  echo "== Plugins, project scope"
  while IFS=$'\t' read -r d pl; do
    if [ -d "$d" ]; then
      run_in "$d" claude plugin update "$pl" -s project
    else
      echo "  skip $pl: $d does not exist"
    fi
  done < <(jq -r '.plugins | to_entries[] | .key as $k | .value[]
      | select(.scope == "project") | "\(.projectPath)\t\($k)"' "$P/installed_plugins.json")

  echo "== Always-load socraticode"
  for f in "$P"/cache/socraticode/socraticode/*/.claude-plugin/mcp.json; do
    [ -f "$f" ] || { echo "  skip: socraticode plugin not installed"; continue; }
    echo "+ alwaysLoad in $f"
    [ "$DRY" = 1 ] && continue
    jq '.mcpServers.socraticode.alwaysLoad = true' "$f" > "$f.tmp" && mv "$f.tmp" "$f" \
      || FAIL+=("alwaysLoad $f")
  done

  echo "== MCP servers"
  # sonarqube MCP runs the mcp/sonarqube image; pull only if it is already
  # there, and only on a local docker (unix socket: default and rootless
  # contexts). tcp:// or ssh:// would pull on a remote host.
  if has docker && docker image inspect mcp/sonarqube >/dev/null 2>&1; then
    local host
    host=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null)}
    case "$host" in
      unix://*|npipe://*) run docker pull mcp/sonarqube ;;
      *) echo "  skip docker pull: docker endpoint is not a local unix socket" ;;
    esac
  else
    echo "  skip sonarqube: no mcp/sonarqube image"
  fi
  if has uv && uv tool list 2>/dev/null | grep -q '^serena-agent '; then
    run uv tool upgrade serena-agent
  else
    echo "  skip serena: not installed with uv"
  fi
  # codebase-memory-mcp's own "update" only points at install.sh, and install.sh
  # without --skip-config rewrites the Claude config. With it, only the binary.
  if [ -f "$HOME/.local/bin/install.sh" ]; then
    run bash "$HOME/.local/bin/install.sh" --skip-config
  else
    echo "  skip codebase-memory: no ~/.local/bin/install.sh (reinstall the release binary by hand)"
  fi
  local cs; cs=$(command -v ccstatusline 2>/dev/null)
  if [ -n "$cs" ] && [ -d "${cs%/*}/node_modules/ccstatusline" ] && has npm; then
    run npm i -g --prefix "${cs%/*}" ccstatusline@latest
  elif has bun && has ccstatusline; then
    run bun add -g ccstatusline@latest
  else
    echo "  skip ccstatusline: bun or ccstatusline not installed"
  fi

  echo "== Plugin versions that changed"
  # Not "diff | grep || echo": with pipefail that prints "none" even on a diff.
  local changed; changed=$(diff <(echo "$before") <(versions) | grep '^[<>]')
  echo "${changed:-  none}"

  if [ "${#FAIL[@]}" -gt 0 ]; then
    echo "== FAILED"; printf '  %s\n' "${FAIL[@]}"
    return 1
  fi
  echo "== OK. Restart open sessions, or run /reload-plugins in each one."
}

main 2>&1
