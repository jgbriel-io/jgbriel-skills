#!/usr/bin/env node
/**
 * PreToolUse gate: every subagent spawn names its model and effort.
 *
 * - `Agent` (alias `Task`): `model` and `effort` are required; `fork` is exempt
 *   because it ignores both. A model above the session's asks the user.
 * - `Bash` running `codex exec`: `-m`/`--model` and
 *   `-c model_reasoning_effort=...` are required.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const RANK = { haiku: 1, sonnet: 2, opus: 3, fable: 4 };

const LEVELS =
  "Levels (CLAUDE.md §3): mechanical → model haiku, effort low | codex -m gpt-6-luna -c model_reasoning_effort=low; " +
  "day-to-day → sonnet, medium | codex -m gpt-6.1-sol -c model_reasoning_effort=medium; " +
  "heavy → opus, high | codex -m gpt-6.1-sol -c model_reasoning_effort=high.";

export function rankOf(model) {
  const name = String(model ?? "").toLowerCase();
  return Object.entries(RANK).find(([alias]) => name.includes(alias))?.[1] ?? null;
}

export function checkAgent(toolInput, sessionModel) {
  if (toolInput?.subagent_type === "fork") return null;
  const missing = ["model", "effort"].filter((key) => !toolInput?.[key]);
  if (missing.length) {
    return { decision: "deny", reason: `Agent spawn without ${missing.join(" and ")}. Set both by task level. ${LEVELS}` };
  }
  const wanted = rankOf(toolInput.model);
  const session = rankOf(sessionModel);
  if (wanted && session && wanted > session) {
    return { decision: "ask", reason: `Subagent model ${toolInput.model} is above the session model ${sessionModel}: the user approves this one.` };
  }
  return null;
}

const CODEX_EXEC = /^\s*(?:\w+=\S*\s+)*(?:timeout\s+\S+\s+)?(?:npx\s+)?(?:\S*[\\/])?codex(?:\.exe|\.cmd)?\s+(?:exec|e)(?=\s|$)/;
const MODEL_FLAG = /\s(?:-m|--model)(?:\s+|=)\S+/;
const EFFORT_FLAG = /model_reasoning_effort\s*=\s*\S+/;

export function checkCodex(command) {
  for (const segment of (command ?? "").split(/&&|\|\||[;|\n(`]|\$\(/)) {
    if (!CODEX_EXEC.test(segment)) continue;
    const missing = [];
    if (!MODEL_FLAG.test(segment)) missing.push("-m <model>");
    if (!EFFORT_FLAG.test(segment)) missing.push("-c model_reasoning_effort=<level>");
    if (missing.length) return { decision: "deny", reason: `codex exec without ${missing.join(" and ")}. ${LEVELS}` };
  }
  return null;
}

export function evaluate(payload) {
  if (payload.tool_name === "Agent" || payload.tool_name === "Task") return checkAgent(payload.tool_input, payload.model);
  if (payload.tool_name === "Bash") return checkCodex(payload.tool_input?.command);
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const verdict = evaluate(JSON.parse(readFileSync(0, "utf8") || "{}"));
  if (verdict) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: verdict.decision,
          permissionDecisionReason: verdict.reason,
        },
      }),
    );
  }
}
