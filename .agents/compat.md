# One fleet, three agents

What each agent reads, per component. Checked 2026-10-09 against Codex CLI 0.162.0, Cursor Agent CLI 2026.09.15 and the vendors' docs (sources at the end).

## Map

| Component | Source here | Claude Code | Codex | Cursor |
|---|---|---|---|---|
| Skills | `skills/<category>/<name>/` | the five plugins | the five plugins, or `~/.agents/skills` links (core) plus `<repo>/.agents/skills` links (enabled plugins) | `~/.agents/skills` links |
| User-invoked skills (the old slash commands) | same, with `disable-model-invocation: true` | `/<plugin>:<name>` (for example `/jgbriel-dev:tdd`; core keeps `jgbriel-skills`) | `allow_implicit_invocation: false` in `agents/openai.yaml` | `disable-model-invocation` is honoured |
| Subagents | `agents/*.md` | core plugin only | generated `~/.codex/agents/<name>.toml` | generated `~/.cursor/agents/<name>.md` |
| Global rules | `claude/CLAUDE.md` | `~/.claude/CLAUDE.md` | generated `~/.codex/AGENTS.md` | none on disk: Settings, User Rules, by hand |
| MCP servers | the table in `scripts/link-agents.mjs` | `claude mcp add` | managed block in `~/.codex/config.toml` | `~/.cursor/mcp.json` |
| Dangerous-command guard | `hooks/guard-dangerous-bash.mjs` | `jgbriel-skills` hook in `.claude-plugin/marketplace.json` | `~/.codex/hooks.json`, trusted once with `/hooks` | `~/.cursor/hooks.json`, `preToolUse` on `Shell` |
| Always-on modes (caveman, ponytail) | the installed skills, read at run time by `hooks/inject-mode.mjs` | each plugin's own hooks | `SessionStart` hook running `inject-mode.mjs` | `sessionStart` hook returning `additional_context` |
| A repo's own Bash gates | `<repo>/.claude/settings.json` `PreToolUse` | read natively | `PreToolUse` hook running `hooks/project-pretooluse.mjs` | not mirrored |
| Per-project memory | `~/.claude/projects/<slug>/memory/MEMORY.md` | read natively | `SessionStart` hook running `hooks/inject-memory.mjs` | not mirrored |
| Settings and permissions | `claude/settings.template.json` | `settings.json` | not mirrored: `approval_policy` and sandbox are a per-user choice | not mirrored: `cli-config.json` permissions |

`scripts/link-agents.mjs` does every row marked generated, linked or merged. Claude Code needs nothing from it.

## Install

| Agent | Route | Updates itself |
|---|---|---|
| Claude Code | `claude plugin marketplace add jgbriel-io/jgbriel-skills`, then `claude plugin install jgbriel-skills@jgbriel`, `claude plugin install jgbriel-dev@jgbriel`, `claude plugin install jgbriel-vault@jgbriel`, `claude plugin install jgbriel-tcc@jgbriel`, `claude plugin install jgbriel-meta@jgbriel` | on a `version` bump |
| Codex | `codex plugin marketplace add jgbriel-io/jgbriel-skills`, then `codex plugin add jgbriel-skills@jgbriel` | on a `version` bump |
| Codex or Cursor, from a clone | `node scripts/link-agents.mjs --repos <projects dir>` | never needs to: the links point into the clone |

For Claude Code, keep `jgbriel-skills` enabled. Set the other four plugins to `false` in the user
`settings.json` `enabledPlugins`. Enable each needed plugin in the repository's committed
`.claude/settings.json`, for example `"jgbriel-dev@jgbriel": true` under `enabledPlugins`.
Worktrees inherit that setting.

Pick one route per agent. The plugin and the links together list every skill twice. The plugin route carries skills only; subagents, global rules, MCP servers and hooks come from the script.

## Not portable

- The `Stop` bell signals completion in Claude Code.
- claude.ai connectors (Figma, Gmail, Drive, Calendar): they belong to the Claude account.
- `allowed-tools` pre-approvals: Codex and Cursor ask for approval by their own rules.
- `model: haiku` on an agent or skill: dropped, so the agent inherits the session model. Codex can set `agents.default_subagent_model`.
- Claude-only plugins (`claude-obsidian`, `i-have-adhd`) and the vendor packs: each ships its own installer for the other agents, so none is vendored here.
- Mode skills are installed per agent by their own installer (`npx skills add ... -a <agent>`, or `codex plugin add` for ponytail), or linked as below. `inject-mode.mjs` only keeps an installed mode on; it installs nothing and copies no rules. The modes and their levels are `MODES` in `inject-mode.mjs`, not hook arguments, so changing them needs no new Codex `/hooks` trust.
- Ponytail's own Codex plugin hooks did not run in a trust-bypassed session while `inject-mode.mjs` did, so Codex gets both modes from the script. Leave the plugin's two hooks untrusted in `/hooks`, or the ruleset is injected twice.
- Cursor merges hook replies, and it is not documented what happens when two `sessionStart` hooks both return `additional_context`. Another tool's hook on the same event may win.

## What the checks showed

- Codex installs this repo from `.claude-plugin/marketplace.json`. Its automatic conversion of `commands/` into skills skipped 8 of the 14 commands, each of them using `$ARGUMENTS` or `model:`. That is why the commands are skills now.
- Codex namespaces linked skills with the plugin that contains them, so `commit` appears as `jgbriel-skills:commit`, the same name as in Claude Code.
- On Windows, Node cannot create directory symlinks without privilege, but junctions work, and Codex followed them.
- Cursor reads `~/.agents/skills`, `~/.claude/skills` and `~/.codex/skills`, and runs the hooks in `~/.claude/settings.json` when third-party imports are on. A skill folder copied into `~/.cursor/skills` goes stale (the copies found here had drifted from the repo) and can list the skill twice next to the link: remove it once the link exists.
- Cursor names the shell tool `Shell` and blocks only on a JSON `permission` reply or exit code 2; the guard speaks both.
- Codex runs a hook only after it is trusted by hash, so a changed hook command needs `/hooks` again.
- Codex reads at most `project_doc_max_bytes` (32 KiB) of instructions, global file included; the script raises it to 64 KiB.
- The guard did not block in Codex 0.162 (2026-10-09). The model ran its shell call inside the code-mode `exec` tool, the trusted `Bash` hook never fired, and `--disable code_mode_host` leaves `gpt-6.1-sol` with no way to run commands at all. The limit on a Codex agent is its sandbox, not the guard.
- Codex has no working per-project skill toggle (`[[skills.config]]` in a project `.codex/config.toml` is ignored), so `link-agents.mjs` links only the core plugin's skills into `~/.agents/skills` and, for each repository under `--repos`, the skills of every plugin its committed `.claude/settings.json` enables (`enabledPlugins["<plugin>@jgbriel"]`) into `<repo>/.agents/skills`, adding `/.agents/skills/` to Git's `info/exclude`.
- claude-obsidian and socraticode reach Codex as junctions from `~/.agents/skills/<name>` (claude-obsidian: from the vault's `.agents/skills/<name>`) into the Claude plugin's marketplace clone (`~/.claude/plugins/marketplaces/<plugin>/skills/<name>`), which Claude's plugin updates keep current. claude-obsidian's own `setup-multi-agent.sh` uses `ln -s`, which Git Bash turns into a copy that goes stale; its skills also need `PRODUCT_ROOT`, set in the vault's `AGENTS.md`. `inject-mode.mjs` keeps i-have-adhd on, with no level. `impeccable`, a standalone skill in `~/.claude/skills`, is linked the same way; Cursor, which reads both folders, lists it twice.
- When Claude Code spawns Codex, its own guard sees only the `codex exec` line, never what Codex runs. Spawn with `-s read-only` (research, review) or `-s workspace-write` (implementation), never `--dangerously-bypass-approvals-and-sandbox`; run it in the background, since an open-ended `codex exec` outlives a 150 s foreground timeout; collect the answer with `-o <file>`. The full lane runbook is `skills/core-loop/implement/SKILL.md` §2a.
- Spawn Codex from the main session, not from a Claude subagent (checked 2026-12-07, Codex 0.163.0, Claude Code 2.1.337). A background process wakes the main session when it exits; a subagent notices only while it keeps making tool calls, and every lane it drove would take a Claude subagent slot.
- Checked locally on Windows 11 with Codex 0.163.0: `-s workspace-write` works on the native sandbox (`[windows] sandbox = "elevated"`) with no extra setup step, writing in the `-C` directory and in `--add-dir`; `git commit` fails on `.git/index.lock` even with `.git` inside the workspace. The docs also keep `<writable_root>/.agents` read-only.
- `--json` events: `thread.started`, `turn.started`, `item.started`/`item.completed`, `turn.completed` (with `usage`), `turn.failed`, `error`. Only `turn.failed` ends a run; `error` can be a retry. The usage-limit codes in the 0.163.0 binary are `usage_limit_reached`, `workspace_owner_usage_limit_reached`, `workspace_member_usage_limit_reached` and `*_credits_depleted`. The exact `turn.failed` payload when quota runs out has not been captured yet.

## Sources

- Codex: [skills](https://developers.openai.com/codex/skills), [subagents](https://developers.openai.com/codex/subagents), [hooks](https://developers.openai.com/codex/hooks), [AGENTS.md](https://developers.openai.com/codex/guides/agents-md), [plugins](https://developers.openai.com/codex/plugins/build), [MCP](https://developers.openai.com/codex/mcp)
- Cursor: [skills](https://cursor.com/docs/context/skills), [subagents](https://cursor.com/docs/subagents), [hooks](https://cursor.com/docs/hooks), [third-party hooks](https://cursor.com/docs/reference/third-party-hooks), [rules](https://cursor.com/docs/context/rules), [plugins](https://cursor.com/docs/plugins)
- The pattern: [mattpocock/skills](https://github.com/mattpocock/skills), `AGENTS.md` and `.agents/install-block.md`
