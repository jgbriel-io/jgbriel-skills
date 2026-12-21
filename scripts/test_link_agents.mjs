#!/usr/bin/env node
/** What link-agents must do, and the one thing it must never do: touch a file it did not write.
 *
 *     node scripts/test_link_agents.mjs
 *
 * The second half runs the real script twice against a throwaway home. The
 * second run changing nothing is the property that makes it safe to re-run.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mcpServers, mergeCursorMcp, rescueForeignTables, mergeCodexHook, mergeCodexMode, mergeCodexProject, mergeCursorHook, mergeCursorMode, parseAgent, renderCodexMcp, setBlock, toCodexAgent, toCursorAgent } from "./link-agents.mjs";
import { modeContext, skillBody } from "../hooks/inject-mode.mjs";
import { memoryDir } from "../hooks/inject-memory.mjs";
import { denial, matches } from "../hooks/project-pretooluse.mjs";

const reviewer = parseAgent("---\nname: reviewer\ndescription: Reviews a diff.\ntools: Read, Grep, Bash\n---\n\nFind bugs.\n");
assert.equal(reviewer.body, "Find bugs.");
assert.match(toCodexAgent(reviewer), /sandbox_mode = "read-only"/);
assert.match(toCodexAgent(reviewer), /developer_instructions = '''\nFind bugs\.\n'''/);
assert.match(toCursorAgent(reviewer), /readonly: true/);
const builder = parseAgent("---\nname: builder\ndescription: Edits.\ntools: Read, Edit\n---\nGo.\n");
assert.doesNotMatch(toCodexAgent(builder), /sandbox_mode|model/);
const locator = parseAgent("---\nname: locator\ndescription: Finds.\ntools: Read\nmodel: haiku\n---\nFind.\n");
assert.match(toCodexAgent(locator), /model = "gpt-6-luna"\nmodel_reasoning_effort = "low"/);
assert.throws(() => toCodexAgent({ ...reviewer, body: "a ''' b" }), /TOML literal/);

const once = setBlock("[hooks.state]\nx = 1\n", "t", "a = 1", "top");
assert.equal(setBlock(once, "t", "a = 1", "top"), once);
assert.equal(setBlock(once, "t", "a = 2", "top").match(/a = \d/g).length, 1);
assert.ok(setBlock("x = 1\n", "t", "[m]", "bottom").endsWith("# <<< t <<<\n"));
assert.equal(setBlock("", "t", "a", "top"), "# >>> t >>>\na\n# <<< t <<<\n");
assert.equal(setBlock(once, "t", null, "top"), "[hooks.state]\nx = 1\n");

const invaded = "x = 1\n\n# >>> m >>>\n[mcp_servers.serena]\na = 1\n\n[projects.'d:\\p']\ntrust_level = \"trusted\"\n# <<< m <<<\n";
const rescued = rescueForeignTables(invaded, "m", ["serena"]);
assert.equal(rescued, "x = 1\n\n[projects.'d:\\p']\ntrust_level = \"trusted\"\n");
assert.equal(rescueForeignTables(rescued, "m", ["serena"]), rescued);

const toml = renderCodexMcp({ s: { command: "c", args: ["a"], env: { K: "v" } } });
assert.equal(toml, '[mcp_servers.s]\ncommand = "c"\nargs = ["a"]\n\n[mcp_servers.s.env]\nK = "v"');
assert.ok(!("socraticode" in mcpServers("codex", {})));
const env = Object.fromEntries(["OLLAMA_MODE", "OLLAMA_URL", "EMBEDDING_MODEL", "EMBEDDING_DIMENSIONS", "QDRANT_MODE", "QDRANT_URL"].map((k) => [k, 1]));
assert.ok("socraticode" in mcpServers("codex", env));
assert.ok(!("SEARCH_DEFAULT_LIMIT" in mcpServers("codex", env).socraticode.env), "optional key absent stays absent");
assert.equal(mcpServers("codex", { ...env, SEARCH_DEFAULT_LIMIT: 1 }).socraticode.env.SEARCH_DEFAULT_LIMIT, "1");
assert.match(renderCodexMcp({ socraticode: mcpServers("codex", { ...env, SEARCH_DEFAULT_LIMIT: 1 }).socraticode }), /\[mcp_servers\.socraticode\.env\][^[]*\nSEARCH_DEFAULT_LIMIT = "1"/);
const oldEntry = mcpServers("cursor", env).socraticode;
const cursorMcp = { mcpServers: { socraticode: { type: "stdio", ...oldEntry, disabled: false, env: { ...oldEntry.env, QDRANT_API_KEY: "k" } }, playwright: { command: "mine" } } };
assert.deepEqual(mergeCursorMcp(cursorMcp, mcpServers("cursor", { ...env, SEARCH_DEFAULT_LIMIT: 1 })), ["playwright"], "foreign entry kept, our entry not reported");
assert.equal(cursorMcp.mcpServers.socraticode.env.SEARCH_DEFAULT_LIMIT, "1", "our earlier entry updated");
assert.equal(cursorMcp.mcpServers.socraticode.env.QDRANT_API_KEY, "k", "user env key kept");
assert.equal(cursorMcp.mcpServers.socraticode.disabled, false, "user field kept");
mergeCursorMcp(cursorMcp, mcpServers("cursor", env));
assert.ok(!("SEARCH_DEFAULT_LIMIT" in cursorMcp.mcpServers.socraticode.env), "managed key removed once it leaves settings");
assert.equal(cursorMcp.mcpServers.playwright.command, "mine");
assert.notEqual(mcpServers("codex", {}).serena.args[2], mcpServers("cursor", {}).serena.args[2]);

const foreign = { matcher: "Bash", hooks: [{ type: "command", command: "orca" }] };
const codex = mergeCodexHook({ hooks: { PreToolUse: [foreign] } }, "node guard-dangerous-bash.mjs");
assert.equal(codex.hooks.PreToolUse[0], foreign);
assert.equal(mergeCodexHook(codex, "node guard-dangerous-bash.mjs").hooks.PreToolUse.length, 2);
const cursor = mergeCursorHook({ hooks: { preToolUse: [{ command: "orca" }] } }, "node guard-dangerous-bash.mjs");
assert.equal(mergeCursorHook(cursor, "node guard-dangerous-bash.mjs").hooks.preToolUse.length, 2);
const reordered = { hooks: { preToolUse: [cursor.hooks.preToolUse[1], cursor.hooks.preToolUse[0]] } };
assert.match(mergeCursorHook(reordered, "node guard-dangerous-bash.mjs").hooks.preToolUse[0].command, /guard/, "owned hook keeps its position");

const codexMode = mergeCodexMode(codex, "node inject-mode.mjs caveman:ultra");
assert.equal(codexMode.hooks.SessionStart.length, 1);
assert.equal(mergeCodexMode(codexMode, "node inject-mode.mjs caveman:ultra").hooks.SessionStart.length, 1);
assert.equal(mergeCodexMode(codexMode, null).hooks.SessionStart.length, 0);
const cursorMode = mergeCursorMode(cursor, "node inject-mode.mjs --cursor caveman:ultra");
assert.equal(mergeCursorMode(cursorMode, "node inject-mode.mjs --cursor caveman:ultra").hooks.sessionStart.length, 1);
assert.equal(cursorMode.hooks.preToolUse.length, 2);

const project = mergeCodexProject(mergeCodexProject({}, "node project-pretooluse.mjs", "node inject-memory.mjs"), "node project-pretooluse.mjs", "node inject-memory.mjs");
assert.equal(project.hooks.PreToolUse.length, 1);
assert.equal(project.hooks.SessionStart.length, 1);
assert.equal(mergeCodexProject(project, null, null).hooks.PreToolUse.length, 0);

assert.ok(matches(undefined, "Bash") && matches("*", "Bash") && matches("Bash|Edit", "Bash"));
assert.ok(!matches("Edit", "Bash") && !matches("Bas", "Bash"));
assert.equal(denial(0, "", ""), null);
assert.equal(denial(2, "", "red checks\n"), "red checks");
assert.equal(denial(0, JSON.stringify({ hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "sonar red" } }), ""), "sonar red");
assert.equal(denial(0, JSON.stringify({ hookSpecificOutput: { permissionDecision: "allow" } }), ""), null);
assert.equal(
  memoryDir("D:\\Projetos\\Freelas\\BARUK\\whitelabel-crm", "H"),
  join("H", ".claude", "projects", "D--Projetos-Freelas-BARUK-whitelabel-crm", "memory"),
);

assert.equal(skillBody("---\nname: x\n---\nRules.\n"), "Rules.");

const script = fileURLToPath(new URL("./link-agents.mjs", import.meta.url));
const fleet = fileURLToPath(new URL("../", import.meta.url));
const plugins = JSON.parse(readFileSync(join(fleet, ".claude-plugin", "marketplace.json"), "utf8")).plugins;
const core = plugins.find((plugin) => plugin.name === "jgbriel-skills");
const dev = plugins.find((plugin) => plugin.name === "jgbriel-dev");
const home = mkdtempSync(join(tmpdir(), "link-agents-"));
try {
  mkdirSync(join(home, ".codex"), { recursive: true });
  mkdirSync(join(home, ".cursor"), { recursive: true });
  mkdirSync(join(home, ".agents", "skills", "caveman"), { recursive: true });
  writeFileSync(join(home, ".agents", "skills", "caveman", "SKILL.md"), "---\nname: caveman\n---\nDrop articles.\n");
  const elsewhere = join(home, "elsewhere");
  mkdirSync(join(elsewhere, "commit"), { recursive: true });
  mkdirSync(join(elsewhere, "gone"), { recursive: true });
  const linkType = process.platform === "win32" ? "junction" : "dir";
  symlinkSync(join(elsewhere, "commit"), join(home, ".agents", "skills", "commit"), linkType);
  symlinkSync(join(elsewhere, "gone"), join(home, ".agents", "skills", "gone"), linkType);
  rmSync(join(elsewhere, "gone"), { recursive: true });
  writeFileSync(join(home, ".codex", "config.toml"), "[hooks.state]\n\n[hooks.state.'x']\nenabled = true\n\n[tui]\nproject_doc_max_bytes = 5\n");
  writeFileSync(join(home, ".codex", "AGENTS.md"), "mine\n");
  writeFileSync(join(home, ".cursor", "mcp.json"), "﻿" + JSON.stringify({ mcpServers: { other: { command: "o" }, playwright: { command: "mine" } } }));
  const stale = basename(dev.skills[0]);
  symlinkSync(resolve(fleet, dev.source, dev.skills[0]), join(home, ".agents", "skills", stale), linkType);
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { env: { ...process.env, LINK_AGENTS_HOME: home, CODEX_HOME: "" }, encoding: "utf8" });
  const snapshot = () =>
    ["config.toml", "AGENTS.md", "hooks.json"].map((f) => join(home, ".codex", f)).concat([join(home, ".cursor", "mcp.json"), join(home, ".cursor", "hooks.json")])
      .map((f) => (existsSync(f) ? readFileSync(f, "utf8") : "")).join("\0") + readdirSync(join(home, ".agents", "skills")).join(",");

  const first = run();
  assert.equal(first.status, 0, first.stderr + first.stdout);
  const guides = join(home, ".claude", "guides");
  const repoGuides = realpathSync(fileURLToPath(new URL("../claude/guides", import.meta.url)));
  assert.ok(existsSync(guides) && lstatSync(guides).isSymbolicLink(), "guides linked");
  assert.equal(realpathSync(guides), repoGuides, "guides resolve to this repo");
  const skills = readdirSync(join(home, ".agents", "skills"));
  assert.deepEqual(skills.sort(), [...new Set([...core.skills.map((skill) => basename(skill)), "caveman", "gone", "commit"])].sort(), "global skills are exactly core plus foreign entries");
  assert.ok(!skills.includes(stale), "old non-core link pruned");
  for (const skill of core.skills) {
    const name = basename(skill);
    if (name === "commit") continue;
    assert.equal(realpathSync(join(home, ".agents", "skills", name)), realpathSync(resolve(fleet, core.source, skill)));
  }
  assert.match(first.stdout, /repository skills.*no --repos supplied/);
  assert.equal(realpathSync(join(home, ".agents", "skills", "commit")), realpathSync(join(elsewhere, "commit")), "foreign link with a fleet name kept");
  assert.ok(lstatSync(join(home, ".agents", "skills", "gone")).isSymbolicLink(), "broken foreign link kept");
  assert.equal(JSON.parse(readFileSync(join(home, ".cursor", "mcp.json"), "utf8")).mcpServers.playwright.command, "mine", "user MCP server kept");
  assert.ok(lstatSync(join(home, ".agents", "skills", "caveman")).isDirectory() && !lstatSync(join(home, ".agents", "skills", "caveman")).isSymbolicLink(), "real folder untouched");
  assert.equal(readFileSync(join(home, ".codex", "AGENTS.md"), "utf8"), "mine\n");
  assert.match(readFileSync(join(home, ".codex", "agents", "reviewer.toml"), "utf8"), /^# generated by/);
  assert.match(readFileSync(join(home, ".cursor", "agents", "reviewer.md"), "utf8"), /^---\nname: reviewer/);
  const config = readFileSync(join(home, ".codex", "config.toml"), "utf8");
  assert.ok(config.startsWith("# >>> jgabriel-skills-top >>>") && config.includes("[mcp_servers.serena]") && config.includes("enabled = true"));
  assert.ok(JSON.parse(readFileSync(join(home, ".cursor", "mcp.json"), "utf8")).mcpServers.other, "foreign MCP server kept");
  assert.equal(JSON.parse(readFileSync(join(home, ".cursor", "hooks.json"), "utf8")).hooks.preToolUse.length, 1);
  const codexHooks = JSON.parse(readFileSync(join(home, ".codex", "hooks.json"), "utf8")).hooks;
  assert.match(codexHooks.SessionStart[0].hooks[0].command, /inject-mode\.mjs$/);
  const cursorSession = JSON.parse(readFileSync(join(home, ".cursor", "hooks.json"), "utf8")).hooks.sessionStart;
  assert.match(cursorSession[0].command, /inject-mode\.mjs --cursor$/);
  const injected = spawnSync(cursorSession[0].command, { shell: true, env: { ...process.env, LINK_AGENTS_HOME: home }, encoding: "utf8" });
  assert.match(JSON.parse(injected.stdout).additional_context, /^CAVEMAN MODE ACTIVE, level: ultra\..*Drop articles\./s);
  assert.equal(modeContext(["ponytail:ultra"], home), "", "a mode whose skill is absent adds nothing");

  const before = snapshot();
  const second = run();
  assert.equal(second.status, 0, second.stderr);
  assert.equal(snapshot(), before, "second run changed something");
  assert.equal(realpathSync(guides), repoGuides, "second run kept the guides link");
  assert.match(second.stdout, /= Claude guides/);

  unlinkSync(guides);
  symlinkSync(join(elsewhere, "missing-guides"), guides, linkType);
  const repaired = run();
  assert.equal(repaired.status, 0, repaired.stderr + repaired.stdout);
  assert.equal(realpathSync(guides), repoGuides, "broken guides link replaced");
  unlinkSync(guides);
  symlinkSync(elsewhere, guides, linkType);
  const foreign = run();
  assert.equal(foreign.status, 0, foreign.stderr + foreign.stdout);
  assert.equal(realpathSync(guides), realpathSync(elsewhere), "foreign guides link kept");
  assert.match(foreign.stdout, /! Claude guides/);
  unlinkSync(guides);
  mkdirSync(guides);
  const directory = run();
  assert.equal(directory.status, 0, directory.stderr + directory.stdout);
  assert.ok(!lstatSync(guides).isSymbolicLink(), "real guides directory kept");
  assert.match(directory.stdout, /! Claude guides/);

  const configPath = join(home, ".codex", "config.toml");
  writeFileSync(configPath, "project_doc_max_bytes = 1000\n" + readFileSync(configPath, "utf8"));
  assert.equal(run().status, 0);
  const owned = readFileSync(configPath, "utf8");
  assert.ok(!owned.includes("65536") && owned.includes("project_doc_max_bytes = 1000\n"), "user root key replaces the managed one");
  assert.ok(owned.includes('model = "gpt-6.1-sol"\nmodel_reasoning_effort = "medium"'), "Codex defaults to the day-to-day tier");

  const projects = join(home, "projects");
  const makeRepo = (path, settings) => {
    mkdirSync(join(path, ".claude"), { recursive: true });
    const init = spawnSync("git", ["init", path], { encoding: "utf8" });
    assert.equal(init.status, 0, init.stderr);
    writeFileSync(join(path, ".claude", "settings.json"), JSON.stringify(settings));
    return path;
  };
  const enabled = makeRepo(join(projects, "team", "dev repo"), { enabledPlugins: { "jgbriel-dev@jgbriel": true } });
  const empty = makeRepo(join(projects, "empty"), { enabledPlugins: { "jgbriel-dev@jgbriel": false } });
  const invalid = makeRepo(join(projects, "invalid"), {});
  writeFileSync(join(invalid, ".claude", "settings.json"), "{");
  const hidden = makeRepo(join(projects, ".hidden", "repo"), { enabledPlugins: { "jgbriel-dev@jgbriel": true } });
  const modules = makeRepo(join(projects, "node_modules", "repo"), { enabledPlugins: { "jgbriel-dev@jgbriel": true } });
  const depth4 = makeRepo(join(projects, "a", "b", "c", "repo"), { enabledPlugins: { "jgbriel-dev@jgbriel": true } });
  const deep = makeRepo(join(projects, "a", "b", "c", "d", "repo"), { enabledPlugins: { "jgbriel-dev@jgbriel": true } });
  const nested = makeRepo(join(enabled, "nested"), { enabledPlugins: { "jgbriel-dev@jgbriel": true } });
  const dest = join(enabled, ".agents", "skills");
  mkdirSync(join(dest, "foreign"), { recursive: true });
  symlinkSync(resolve(fleet, core.source, core.skills[0]), join(dest, "old-owned"), linkType);
  symlinkSync(join(elsewhere, "commit"), join(dest, "foreign-link"), linkType);
  const exclude = (repo) => {
    const result = spawnSync("git", ["-C", repo, "rev-parse", "--git-path", "info/exclude"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return resolve(repo, result.stdout.trim());
  };
  const excludePath = exclude(enabled);
  writeFileSync(excludePath, "# keep this");
  const beforePreview = snapshot();
  const preview = run("--dry-run", "--repos", projects, "--repos", empty);
  assert.equal(preview.status, 0, preview.stderr + preview.stdout);
  assert.equal(snapshot(), beforePreview, "dry run kept global state");
  assert.ok(!existsSync(join(depth4, ".agents")), "dry run created no repository links");
  assert.deepEqual(readdirSync(dest).sort(), ["foreign", "foreign-link", "old-owned"]);
  assert.equal(readFileSync(excludePath, "utf8"), "# keep this");
  assert.ok(!existsSync(join(empty, ".agents")));
  const repoRun = run("--repos", projects, "--repos", empty);
  assert.equal(repoRun.status, 0, repoRun.stderr + repoRun.stdout);
  assert.match(repoRun.stdout, /cannot parse settings.json/);
  assert.ok(!repoRun.stdout.includes(join(empty, ".agents").replace(/\\/g, "/")), "empty repo stays quiet");
  assert.deepEqual(readdirSync(dest).sort(), [...dev.skills.map((skill) => basename(skill)), "foreign", "foreign-link"].sort());
  for (const skill of dev.skills) assert.equal(realpathSync(join(dest, basename(skill))), realpathSync(resolve(fleet, dev.source, skill)));
  assert.ok(!lstatSync(join(dest, "foreign")).isSymbolicLink(), "foreign folder kept");
  assert.equal(realpathSync(join(dest, "foreign-link")), realpathSync(join(elsewhere, "commit")));
  assert.equal(readFileSync(excludePath, "utf8"), "# keep this\n/.agents/skills/\n");
  assert.ok(existsSync(join(depth4, ".agents", "skills")), "depth four scanned");
  for (const repo of [empty, hidden, modules, deep, nested, invalid]) assert.ok(!existsSync(join(repo, ".agents")), `repo skipped: ${repo}`);
  const repeated = run("--repos", enabled);
  assert.equal(repeated.status, 0, repeated.stderr + repeated.stdout);
  assert.equal(readFileSync(excludePath, "utf8").split("\n").filter((line) => line === "/.agents/skills/").length, 1);
  writeFileSync(join(enabled, ".claude", "settings.json"), "{}");
  const disabled = run("--repos", enabled);
  assert.equal(disabled.status, 0, disabled.stderr + disabled.stdout);
  assert.deepEqual(readdirSync(dest).sort(), ["foreign", "foreign-link"], "disabled plugin links pruned");
  assert.ok(!existsSync(join(enabled, ".gitignore")), "no gitignore created");
  const fileRepo = join(home, "file-repo");
  mkdirSync(join(fileRepo, ".claude"), { recursive: true });
  const separate = spawnSync("git", ["init", "--separate-git-dir", join(home, "separate-git"), fileRepo], { encoding: "utf8" });
  assert.equal(separate.status, 0, separate.stderr);
  writeFileSync(join(fileRepo, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { "jgbriel-dev@jgbriel": true } }));
  const fileExclude = exclude(fileRepo);
  unlinkSync(fileExclude);
  const fileRun = run("--repos", fileRepo);
  assert.equal(fileRun.status, 0, fileRun.stderr + fileRun.stdout);
  assert.ok(lstatSync(join(fileRepo, ".git")).isFile(), "git file fixture");
  assert.equal(readFileSync(fileExclude, "utf8"), "/.agents/skills/\n", "missing exclude created at git-reported path");
  assert.deepEqual(readdirSync(join(fileRepo, ".agents", "skills")).sort(), dev.skills.map((skill) => basename(skill)).sort());
  const invalidArgs = run("--repos");
  assert.notEqual(invalidArgs.status, 0);
  assert.match(invalidArgs.stderr, /usage:/);

  writeFileSync(join(home, ".cursor", "hooks.json"), "{ // comment\n}");
  const untouched = snapshot();
  const broken = run();
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /nothing was changed/);
  assert.equal(snapshot(), untouched, "a parse failure wrote something");
} finally {
  rmSync(home, { recursive: true, force: true });
}

console.log("ok — link-agents");
