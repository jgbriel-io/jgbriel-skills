#!/usr/bin/env node
/** The two pieces of bootstrap.mjs that are logic rather than shelling out.
 *
 *     node scripts/test_bootstrap.mjs
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { assetFor, claudeSettingsFiles, managedSettingsPath, mergeHooks, PATCH_HOOK, SERENA_HOOKS, writeSettings } from "./bootstrap.mjs";

// Per-platform asset names. Getting one wrong downloads a 404 page and extracts nothing.
assert.match(assetFor("uv", "linux", "x64").file, /x86_64-unknown-linux-gnu\.tar\.gz$/);
assert.match(assetFor("uv", "win32", "x64").file, /x86_64-pc-windows-msvc\.zip$/);
assert.match(assetFor("uv", "darwin", "arm64").file, /aarch64-apple-darwin\.tar\.gz$/);

// The release this one comes from has no Windows build, so the step must be
// skippable rather than fail — this null is what makes the script say so.
assert.equal(assetFor("codebase-memory-mcp", "win32", "x64"), null);
assert.match(assetFor("codebase-memory-mcp", "linux", "x64").file, /linux-amd64\.tar\.gz$/);

// Merging into empty settings adds all four hooks...
const settings = {};
const added = mergeHooks(settings, SERENA_HOOKS("/bin/serena-hooks"));
assert.equal(added.length, 4);
assert.equal(settings.hooks.PreToolUse.length, 2);

// ...and merging again adds none. Re-running the installer is the normal path.
assert.deepEqual(mergeHooks(settings, SERENA_HOOKS("/bin/serena-hooks")), []);

// An existing unrelated hook survives the merge.
const withOthers = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "beep" }] }] } };
mergeHooks(withOthers, SERENA_HOOKS("/bin/serena-hooks"));
assert.equal(withOthers.hooks.SessionStart.length, 2);
assert.equal(withOthers.hooks.SessionStart[0].hooks[0].command, "beep");

const patchSettings = {};
const patchHook = PATCH_HOOK("/bin/node", "/hooks/patch-context-mode-matcher.mjs");
assert.deepEqual(mergeHooks(patchSettings, patchHook), ['"/bin/node" "/hooks/patch-context-mode-matcher.mjs"']);
assert.deepEqual(patchSettings.hooks.SessionStart, [{
  matcher: "startup",
  hooks: [{ type: "command", command: '"/bin/node" "/hooks/patch-context-mode-matcher.mjs"' }],
}]);
assert.deepEqual(mergeHooks(patchSettings, patchHook), []);
assert.equal(patchSettings.hooks.SessionStart.length, 1);

assert.equal(managedSettingsPath("win32"), "C:\\Program Files\\ClaudeCode\\managed-settings.json");
assert.equal(managedSettingsPath("linux"), null);

const fakeHome = mkdtempSync(join(tmpdir(), "bootstrap-"));
const fakeAppData = join(fakeHome, "AppData");
for (const [id, withSettings] of [["p1", true], ["p2", false]]) {
  mkdirSync(join(fakeAppData, "orca", "claude-profiles", id, "home"), { recursive: true });
  if (withSettings) writeFileSync(join(fakeAppData, "orca", "claude-profiles", id, "home", "settings.json"), "{}");
}
assert.deepEqual(claudeSettingsFiles(fakeHome, fakeAppData), [
  join(fakeHome, ".claude", "settings.json"),
  join(fakeAppData, "orca", "claude-profiles", "p1", "home", "settings.json"),
]);
assert.deepEqual(claudeSettingsFiles(join(fakeHome, "nobody"), undefined), [join(fakeHome, "nobody", ".claude", "settings.json")]);
const savedXdg = process.env.XDG_CONFIG_HOME;
try {
  process.env.XDG_CONFIG_HOME = fakeAppData;
  assert.deepEqual(claudeSettingsFiles(fakeHome, undefined), claudeSettingsFiles(fakeHome, fakeAppData));
  assert.deepEqual(claudeSettingsFiles(fakeHome, join(fakeHome, "other")), [join(fakeHome, ".claude", "settings.json")]);
  delete process.env.XDG_CONFIG_HOME;
  const defaultSettings = join(fakeHome, ".config", "orca", "claude-profiles", "default", "home", "settings.json");
  mkdirSync(dirname(defaultSettings), { recursive: true });
  writeFileSync(defaultSettings, "{}");
  assert.deepEqual(claudeSettingsFiles(fakeHome, undefined), [join(fakeHome, ".claude", "settings.json"), defaultSettings]);
} finally {
  if (savedXdg === undefined) delete process.env.XDG_CONFIG_HOME;
  else process.env.XDG_CONFIG_HOME = savedXdg;
}
const settingsFile = join(fakeHome, ".claude", "settings.json");
const backup = `${settingsFile}.bak-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
writeSettings(settingsFile, { first: true });
assert.deepEqual(JSON.parse(readFileSync(settingsFile, "utf8")), { first: true });
assert.equal(existsSync(backup), false);
writeSettings(settingsFile, { second: true });
assert.deepEqual(JSON.parse(readFileSync(backup, "utf8")), { first: true });
assert.deepEqual(JSON.parse(readFileSync(settingsFile, "utf8")), { second: true });
writeSettings(settingsFile, { third: true });
assert.deepEqual(JSON.parse(readFileSync(backup, "utf8")), { first: true });
assert.deepEqual(JSON.parse(readFileSync(settingsFile, "utf8")), { third: true });
assert.equal(existsSync(`${settingsFile}.tmp`), false);
rmSync(fakeHome, { recursive: true, force: true });

console.log("ok — 28 checks");
