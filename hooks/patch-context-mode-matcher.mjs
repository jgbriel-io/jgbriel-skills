#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Exclude socraticode from the known context-mode MCP alternative. */
export function patchMatcher(matcher) {
  const patched = "|mcp__(?!(plugin_socraticode_)?socraticode__).*)";
  if (matcher.includes(patched)) return matcher;
  if (matcher.includes("|mcp__.*)")) return matcher.replace("|mcp__.*)", patched);
  return null;
}

/** Patch post-tool matchers and count unrecognized formats. */
export function patchHooksConfig(config) {
  let changed = false;
  let unknown = 0;
  for (const event of ["PostToolUse", "PostToolUseFailure"]) {
    for (const entry of config.hooks?.[event] ?? []) {
      const matcher = patchMatcher(entry.matcher);
      if (matcher === null) unknown++;
      else if (matcher !== entry.matcher) {
        entry.matcher = matcher;
        changed = true;
      }
    }
  }
  return { changed, unknown };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
    const installed = JSON.parse(readFileSync(join(configDir, "plugins", "installed_plugins.json"), "utf8"));
    let changed = false;
    let unknown = 0;
    for (const [name, entries] of Object.entries(installed.plugins ?? {})) {
      if (!name.startsWith("context-mode@")) continue;
      for (const { installPath } of entries) {
        try {
          const file = join(installPath, "hooks", "claude-code.json");
          const config = JSON.parse(readFileSync(file, "utf8"));
          const result = patchHooksConfig(config);
          if (result.changed) {
            writeFileSync(file, JSON.stringify(config, null, 2) + "\n");
            changed = true;
          }
          unknown += result.unknown;
        } catch {}
      }
    }
    const messages = [];
    if (changed) messages.push("context-mode matcher patched to skip socraticode; takes effect next session");
    if (unknown) messages.push("context-mode's matcher format changed and the socraticode patch was not applied to unknown matchers");
    if (messages.length) process.stdout.write(JSON.stringify({ systemMessage: messages.join("; ") }));
  } catch {}
}
