#!/usr/bin/env node
// PreToolUse hook for Bash. Blocks catastrophic commands the permissions
// allowlist might let slip through (e.g. `bash -c 'rm -rf /'`).
// Reads JSON from stdin: { tool_name, tool_input: { command } }.
// Exit code 2 + stderr message -> Claude Code and Codex block the tool call.
// Cursor names the tool "Shell" and wants `{ "permission": ... }` on stdout.

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DENY_PATTERNS = [
  // Filesystem catastrophic
  /\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)\s+~\s*(\/\s*)?$/i,
  /\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)\s+\$HOME/i,
  /\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)\s+\*/,
  /\bsudo\b/i,
  /\bmkfs\b/i,
  /\bdd\s+if=/i,
  /\bshred\b/i,
  /\bformat\s+[a-z]:/i,
  /\bdiskpart\b/i,
  /\b:\(\)\s*\{\s*:\|:&\s*\}\s*;:/,
  /\bcurl\s+[^|]*\|\s*(sh|bash|zsh)\b/i,
  /\bwget\s+[^|]*\|\s*(sh|bash|zsh)\b/i,
  // $env:USERPROFILE/$env:HOME are opaque like $HOME below — any subpath, not just the root, is denied.
  /\bRemove-Item\s+(?:-\S+\s+)*-Recurse\s+(?:-\S+\s+)*-Force\s+(?:-Path\s+)?\$env:(USERPROFILE|HOME)\b/i,
  />\s*\/dev\/sd[a-z]/i,

  // Git destructive
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+clean\s+-[a-z]*f/i,
  // Case-sensitive: `-D` force-deletes, `-d` refuses to drop an unmerged
  // branch and is how a merged branch is cleaned up.
  /\bgit\s+branch\s+-D\b/,
  /\bgit\s+checkout\s+\.\s*$/i,
  /\bgit\s+restore\s+\.\s*$/i,
];

// `rm -rf` against an absolute path used to be blocked outright, which caught
// every ordinary deletion under a home directory. What must not be deleted is
// the root, a system directory, or a whole home: all of those are one or two
// segments deep. Anything deeper is a normal path and stays allowed. The same
// reasoning applies verbatim to Windows: `C:\`, `C:\Users`, `C:\Users\name`
// are the drive-letter equivalents of `/`, `/etc`, `/home/user`.
const SHALLOW_RM =
  /\brm\s+(?:-[a-z]+\s+)*-[a-z]*(?:rf|fr)[a-z]*\s+(?:-[a-z]+\s+)*(\/[^\s;|&]*|[A-Za-z]:[\\/][^\s;|&]*)/i;

// PowerShell's equivalent of `rm -rf`, reached when a command shells out to
// `powershell`/`pwsh` from inside the Bash tool (which is Git Bash even on
// Windows). Same shallow-path check as SHALLOW_RM, via isShallowAbsolutePath.
const SHALLOW_REMOVE_ITEM =
  /\bRemove-Item\s+(?:-\S+\s+)*-Recurse\s+(?:-\S+\s+)*-Force\s+(?:-Path\s+)?([A-Za-z]:[\\/][^\s;|&]*|~(?=\s|$))/i;

/**
 * True when an absolute `rm -rf` / `Remove-Item -Recurse -Force` target is
 * the root or shallow enough to be a system directory or a home: `/`, `/etc`,
 * `/home/user`, `C:\`, `C:\Users`, `C:\Users\name`, or bare `~`. Deeper is fine.
 */
export function isShallowAbsolutePath(target) {
  if (target === "~") return true;
  const isWindows = /^[A-Za-z]:[\\/]/.test(target);
  const body = isWindows ? target.slice(2) : target;
  const segments = body.replace(/[\\/]+$/, "").split(/[\\/]+/).filter(Boolean);
  return segments.length <= 2;
}

/**
 * True when the last command on `line` is a shell, so the heredoc that follows
 * is a script rather than data: `bash <<EOF`, `cat f | sh -s <<EOF`,
 * `/bin/zsh <<EOF`, `LC_ALL=C bash <<EOF`.
 */
export function isShellCommand(line) {
  const segment = line.split(/\|\||&&|[|;&]|\$\(|\(/).pop();
  const word = segment
    .trim()
    .split(/\s+/)
    .find((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w));
  return /^(ba|z|k|da)?sh$/i.test((word ?? "").replace(/^.*\//, ""));
}

/**
 * Removes heredoc bodies that are data rather than code.
 *
 * The hook matches the command's text, so writing documentation THAT MENTIONS
 * `sudo` through `cat > file <<'EOF'` used to be refused as if it ran sudo.
 * A heredoc fed to a shell is still executed, so those bodies are kept and
 * scanned; every other body is payload for python, cat, jq or a file write.
 */
export function stripDataHeredocs(cmd) {
  const start = /<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g;
  let out = "";
  let last = 0;
  let m;
  while ((m = start.exec(cmd)) !== null) {
    const tag = m[2];
    const lineStart = cmd.lastIndexOf("\n", m.index) + 1;
    const line = cmd.slice(lineStart, m.index);
    // `bash <<EOF` / `sh -s <<EOF` run what follows: keep it under inspection.
    // Only the command RECEIVING the heredoc counts. Matching `sh` anywhere on
    // the line also matched a mention of one, so a PR body went unstripped
    // behind `gh pr create --title "fix: bash guard" --body-file - <<'EOF'`.
    if (isShellCommand(line)) continue;
    const bodyStart = cmd.indexOf("\n", start.lastIndex);
    if (bodyStart === -1) break;
    const end = new RegExp(`^\\s*${tag}\\s*$`, "m");
    const rest = cmd.slice(bodyStart + 1);
    const hit = end.exec(rest);
    const bodyEnd = hit ? bodyStart + 1 + hit.index + hit[0].length : cmd.length;
    out += cmd.slice(last, bodyStart + 1);
    last = bodyEnd;
    start.lastIndex = bodyEnd;
  }
  return out + cmd.slice(last);
}

const FORCE_PUSH = /git push force/;

export function hasForcePush(command) {
  for (const segment of command.split(/&&|\|\||[;|\n]/)) {
    const words = (segment.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [])
      .map((word) => word.replace(/"([^"]*)"|'([^']*)'/g, (_, double, single) => double ?? single));
    const git = words.findIndex((word) => /^(?:.*\/)?git$/i.test(word));
    if (git < 0) continue;
    let i = git + 1;
    while (i < words.length && words[i].startsWith('-')) {
      if (/^-(?:C|c)$/.test(words[i]) || /^(?:--git-dir|--work-tree|--namespace|--config-env)$/.test(words[i])) i++;
      i++;
    }
    if (words[i] !== 'push') continue;
    for (const word of words.slice(i + 1)) {
      if (/^--force(?:-with-lease)?(?:=.*)?$/.test(word) || /^-[^-]*f/.test(word) || /^\+/.test(word)) return true;
    }
  }
  return false;
}

/** The pattern that blocks this command, or null when it is allowed. */
export function dangerousPattern(command) {
  const stripped = stripDataHeredocs(String(command));
  const norm = stripped.replace(/\s+/g, " ").trim();
  if (!norm) return null;
  if (hasForcePush(stripped)) return FORCE_PUSH;

  const shallowRm = SHALLOW_RM.exec(norm);
  if (shallowRm && isShallowAbsolutePath(shallowRm[1])) return SHALLOW_RM;

  const shallowRi = SHALLOW_REMOVE_ITEM.exec(norm);
  if (shallowRi && isShallowAbsolutePath(shallowRi[1])) return SHALLOW_REMOVE_ITEM;

  return DENY_PATTERNS.find((re) => re.test(norm)) ?? null;
}

function main() {
  let raw = "";
  try {
    raw = readFileSync(0, "utf8");
  } catch {
    process.exit(0);
  }

  let payload;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    process.exit(0);
  }

  const cursor = payload.tool_name === "Shell";
  if (payload.tool_name !== "Bash" && !cursor) process.exit(0);

  const cmd = String(payload?.tool_input?.command ?? "");
  if (!cmd) process.exit(0);

  const hit = dangerousPattern(cmd);
  if (hit) {
    const message = `[guard-dangerous-bash] BLOCKED: matched ${hit}\nCommand: ${cmd.replace(/\s+/g, " ").trim()}\n`;
    if (cursor) {
      process.stdout.write(JSON.stringify({ permission: "deny", user_message: message, agent_message: message }));
      process.exit(0);
    }
    process.stderr.write(message);
    process.exit(2);
  }
  if (cursor) process.stdout.write(JSON.stringify({ permission: "allow" }));
  process.exit(0);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
