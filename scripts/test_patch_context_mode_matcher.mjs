#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { patchMatcher, patchHooksConfig } from "../hooks/patch-context-mode-matcher.mjs";

const original = "^(Bash|PowerShell|Read|Grep|WebFetch|Write|Edit|NotebookEdit|mcp__plugin_context-mode_context-mode__ctx_.*|mcp__.*)$";
const patched = patchMatcher(original);
assert.equal(patched, original.replace("|mcp__.*)", "|mcp__(?!(plugin_socraticode_)?socraticode__).*)"));
assert.ok(patched.includes("|mcp__plugin_context-mode_context-mode__ctx_.*|"));
assert.equal(patchMatcher(patched), patched);
assert.equal(patchMatcher("^(Read|Bash)$"), null);
const matcher = new RegExp(patched);
for (const name of ["mcp__plugin_socraticode_socraticode__codebase_search", "mcp__socraticode__codebase_search"]) {
  assert.equal(matcher.test(name), false);
}
for (const name of ["Bash", "Read", "mcp__serena__find_symbol", "mcp__plugin_context-mode_context-mode__ctx_search"]) {
  assert.equal(matcher.test(name), true);
}

const config = { hooks: {
  PreToolUse: [{ matcher: original }],
  PostToolUse: [{ matcher: original }, { matcher: "unknown" }],
  PostToolUseFailure: [{ matcher: original }],
} };
assert.deepEqual(patchHooksConfig(config), { changed: true, unknown: 1 });
assert.equal(config.hooks.PreToolUse[0].matcher, original);
assert.equal(config.hooks.PostToolUse[0].matcher, patched);
assert.equal(config.hooks.PostToolUse[1].matcher, "unknown");
assert.equal(config.hooks.PostToolUseFailure[0].matcher, patched);
assert.deepEqual(patchHooksConfig(config), { changed: false, unknown: 1 });
assert.deepEqual(patchHooksConfig({}), { changed: false, unknown: 0 });

const hook = fileURLToPath(new URL("../hooks/patch-context-mode-matcher.mjs", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "context-mode-matcher-"));
try {
  const configDir = join(work, "config");
  const registry = join(configDir, "plugins", "installed_plugins.json");
  mkdirSync(join(configDir, "plugins"), { recursive: true });
  const installs = [join(work, "install-one"), join(work, "install-two")];
  const files = installs.map((installPath) => join(installPath, "hooks", "claude-code.json"));
  for (const installPath of installs) {
    mkdirSync(join(installPath, "hooks"), { recursive: true });
    writeFileSync(join(installPath, "hooks", "claude-code.json"), JSON.stringify({ hooks: {
      PreToolUse: [{ matcher: original }],
      PostToolUse: [{ matcher: original }],
      PostToolUseFailure: [{ matcher: original }],
    } }));
  }
  writeFileSync(registry, JSON.stringify({ version: 2, plugins: {
    "context-mode@context-mode": installs.map((installPath) => ({ scope: "user", installPath })),
    "other@market": [{ installPath: installs[0] }],
  } }));
  const run = () => {
    const result = spawnSync(process.execPath, [hook], {
      env: { ...process.env, CLAUDE_CONFIG_DIR: configDir }, encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    return result.stdout;
  };
  assert.match(JSON.parse(run()).systemMessage, /patched to skip socraticode; takes effect next session/);
  for (const file of files) {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(saved.hooks.PostToolUse[0].matcher, patched);
    assert.equal(saved.hooks.PostToolUseFailure[0].matcher, patched);
    assert.equal(saved.hooks.PreToolUse[0].matcher, original);
    assert.ok(readFileSync(file, "utf8").endsWith("\n"));
  }
  const snapshots = files.map((file) => ({ text: readFileSync(file, "utf8"), mtime: statSync(file).mtimeMs }));
  assert.equal(run(), "");
  files.forEach((file, index) => {
    assert.equal(readFileSync(file, "utf8"), snapshots[index].text);
    assert.equal(statSync(file).mtimeMs, snapshots[index].mtime);
  });
  const unknown = JSON.stringify({ hooks: { PostToolUse: [{ matcher: "unknown" }] } });
  writeFileSync(files[0], unknown);
  assert.match(JSON.parse(run()).systemMessage, /matcher format changed.*patch was not applied/);
  assert.equal(readFileSync(files[0], "utf8"), unknown);
  writeFileSync(files[0], "invalid JSON");
  assert.equal(run(), "");
  writeFileSync(registry, JSON.stringify({ plugins: { "context-mode@other": [{ installPath: join(work, "missing") }] } }));
  assert.equal(run(), "");
  writeFileSync(registry, JSON.stringify({ plugins: {} }));
  assert.equal(run(), "");
  writeFileSync(registry, "invalid JSON");
  assert.equal(run(), "");
  rmSync(registry);
  assert.equal(run(), "");
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log("patch-context-mode-matcher: all cases pass");
