#!/usr/bin/env node
/** What the subagent-tier gate must block, ask about, and let through.
 *
 *     node scripts/test_require_subagent_tier.mjs
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkAgent, checkCodex, evaluate } from "../hooks/require-subagent-tier.mjs";

const OPUS = "claude-opus-5-5";
const decision = (verdict) => verdict?.decision ?? "allow";

assert.equal(decision(checkAgent({ subagent_type: "Explore", model: "haiku", effort: "low" }, OPUS)), "allow");
assert.equal(decision(checkAgent({ model: "opus", effort: "high" }, OPUS)), "allow");
assert.equal(decision(checkAgent({ subagent_type: "fork" }, OPUS)), "allow");
assert.equal(decision(checkAgent({ model: "sonnet" }, OPUS)), "deny");
assert.equal(decision(checkAgent({ effort: "low" }, OPUS)), "deny");
assert.equal(decision(checkAgent({}, OPUS)), "deny");
assert.match(checkAgent({}, OPUS).reason, /model and effort/);
assert.equal(decision(checkAgent({ model: "fable", effort: "high" }, OPUS)), "ask");
assert.equal(decision(checkAgent({ model: "opus", effort: "high" }, "claude-sonnet-5-5")), "ask");
assert.equal(decision(checkAgent({ model: "opus", effort: "high" }, undefined)), "allow");

assert.equal(decision(checkCodex("codex exec -m gpt-6-luna -c model_reasoning_effort=low 'fix it'")), "allow");
assert.equal(decision(checkCodex("cd /x && codex exec --model=gpt-6.1-sol -c model_reasoning_effort=high -")), "allow");
assert.equal(decision(checkCodex("codex exec 'fix it'")), "deny");
assert.equal(decision(checkCodex("codex exec -m gpt-6.1-sol 'fix it'")), "deny");
assert.equal(decision(checkCodex("codex e -c model_reasoning_effort=low 'x'")), "deny");
assert.equal(decision(checkCodex("claude -p ok --model haiku && codex exec -c model_reasoning_effort=low 'x'")), "deny");
assert.equal(decision(checkCodex("codex exec -m a -c model_reasoning_effort=low 'x'; codex exec -c model_reasoning_effort=low 'y'")), "deny");
assert.equal(decision(checkCodex("codex exec -m a -c model_reasoning_effort=low 'x' | tee out.txt")), "allow");
assert.equal(decision(checkCodex("git commit -F - <<'EOF'\nfix: x\n\n- a --model flag satisfied the codex exec check\nEOF")), "allow");
assert.equal(decision(checkCodex("out=$(codex exec 'x')")), "deny");
assert.equal(decision(checkCodex("CODEX_HOME=/tmp/c timeout 120 codex exec 'x'")), "deny");
assert.equal(decision(checkCodex("/usr/bin/codex.exe exec 'x'")), "deny");
assert.equal(decision(checkCodex("codex --version")), "allow");
assert.equal(decision(checkCodex("codex login")), "allow");
assert.equal(decision(checkCodex("grep -n 'codex exec' CLAUDE.md")), "allow");
assert.equal(decision(checkCodex("git log --oneline")), "allow");

assert.equal(decision(evaluate({ tool_name: "Task", tool_input: {}, model: OPUS })), "deny");
assert.equal(decision(evaluate({ tool_name: "Read", tool_input: {} })), "allow");

const hook = fileURLToPath(new URL("../hooks/require-subagent-tier.mjs", import.meta.url));
const run = (payload) => spawnSync(process.execPath, [hook], { input: JSON.stringify(payload), encoding: "utf8" });
const denied = run({ tool_name: "Agent", tool_input: { model: "haiku" }, model: OPUS });
assert.equal(denied.status, 0);
assert.equal(JSON.parse(denied.stdout).hookSpecificOutput.permissionDecision, "deny");
assert.equal(run({ tool_name: "Agent", tool_input: { model: "haiku", effort: "low" }, model: OPUS }).stdout, "");

console.log("require-subagent-tier: all cases pass");
