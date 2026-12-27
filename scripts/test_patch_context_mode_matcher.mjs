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
assert.equal(patchMatcher("^(Read|Bash)$"), "^(Read|Bash)$");
assert.equal(patchMatcher("^(Bash|Read)$"), "^(Bash|Read)$");
assert.equal(patchMatcher("^(Bash|mcp__[)$"), null);
assert.equal(patchMatcher("^(Bash|mcp__.+)$"), null);
const upstreamExcluded = "^(Bash|mcp__(?!(?:plugin_socraticode_socraticode|socraticode)__).+)$";
assert.equal(patchMatcher(upstreamExcluded), upstreamExcluded);
const matcher = new RegExp(patched);
for (const name of ["mcp__plugin_socraticode_socraticode__codebase_search", "mcp__socraticode__codebase_search"]) {
  assert.equal(matcher.test(name), false);
}
for (const name of ["Bash", "Read", "mcp__plugin_github_github__x", "mcp__socraticode_extra__x", "mcp__plugin_socraticode_other__x", "mcp__serena__find_symbol", "mcp__plugin_context-mode_context-mode__ctx_search"]) {
  assert.equal(matcher.test(name), true);
}

const config = { hooks: {
  PreToolUse: [{ matcher: original }],
  PostToolUse: [{ matcher: original }, { matcher: "^(Bash|mcp__.+)$" }],
  PostToolUseFailure: [{ matcher: original }],
} };
assert.deepEqual(patchHooksConfig(config), { changed: true, unknown: 1 });
assert.equal(config.hooks.PreToolUse[0].matcher, original);
assert.equal(config.hooks.PostToolUse[0].matcher, patched);
assert.equal(config.hooks.PostToolUse[1].matcher, "^(Bash|mcp__.+)$");
assert.equal(config.hooks.PostToolUseFailure[0].matcher, patched);
assert.deepEqual(patchHooksConfig(config), { changed: false, unknown: 1 });
assert.deepEqual(patchHooksConfig({}), { changed: false, unknown: 0 });
for (const entry of [{}, null, { matcher: 1 }, { matcher: null }]) {
  const malformed = { hooks: { PostToolUse: [entry, { matcher: original }] } };
  assert.doesNotThrow(() => {
    assert.deepEqual(patchHooksConfig(malformed), { changed: true, unknown: 1 });
  });
  assert.equal(malformed.hooks.PostToolUse[1].matcher, patched);
}
for (const entries of [{}, "invalid", null]) {
  assert.doesNotThrow(() => {
    assert.deepEqual(patchHooksConfig({ hooks: { PostToolUse: entries } }), { changed: false, unknown: 1 });
  });
}
assert.doesNotThrow(() => {
  assert.deepEqual(patchHooksConfig({ hooks: {} }), { changed: false, unknown: 0 });
});

const hook = fileURLToPath(new URL("../hooks/patch-context-mode-matcher.mjs", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "context-mode-matcher-"));
try {
  const configDir = join(work, "config");
  const registry = join(configDir, "plugins", "installed_plugins.json");
  mkdirSync(join(configDir, "plugins"), { recursive: true });
  const installs = [join(work, "install-one"), join(work, "install-two")];
  const otherInstall = join(work, "install-other");
  const otherFile = join(otherInstall, "hooks", "claude-code.json");
  const files = installs.map((installPath) => join(installPath, "hooks", "claude-code.json"));
  for (const installPath of [...installs, otherInstall]) {
    mkdirSync(join(installPath, "hooks"), { recursive: true });
    writeFileSync(join(installPath, "hooks", "claude-code.json"), JSON.stringify({ hooks: {
      PreToolUse: [{ matcher: original }],
      PostToolUse: [{ matcher: original }],
      PostToolUseFailure: [{ matcher: original }],
    } }));
  }
  const otherBytes = readFileSync(otherFile);
  writeFileSync(registry, JSON.stringify({ version: 2, plugins: {
    "context-mode@malformed-object": {},
    "context-mode@malformed-string": "invalid",
    "context-mode@malformed-null": null,
    "context-mode@context-mode": [null, ...installs.map((installPath) => ({ scope: "user", installPath }))],
    "other@market": [{ installPath: otherInstall }],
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
  assert.deepEqual(readFileSync(otherFile), otherBytes);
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
  const unknown = JSON.stringify({ hooks: { PostToolUse: [{ matcher: "^(Bash|mcp__.+)$" }] } });
  writeFileSync(files[0], unknown);
  assert.match(JSON.parse(run()).systemMessage, /matcher format changed.*patch was not applied/);
  assert.equal(readFileSync(files[0], "utf8"), unknown);
  const malformed = JSON.stringify({ hooks: { PostToolUse: [null, {}, { matcher: original }], PostToolUseFailure: {} } });
  writeFileSync(files[0], malformed);
  const message = JSON.parse(run()).systemMessage;
  assert.match(message, /patched to skip socraticode/);
  assert.match(message, /matcher format changed.*patch was not applied/);
  assert.equal(JSON.parse(readFileSync(files[0], "utf8")).hooks.PostToolUse[2].matcher, patched);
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
  assert.deepEqual(readFileSync(otherFile), otherBytes);
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log("patch-context-mode-matcher: all cases pass");
