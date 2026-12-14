# Global CLAUDE.md revision history

Why each rule in `claude/CLAUDE.md` changed. Moved out of the file itself on 2026-12-13 so it stops loading in every session.

_Revised: 2026-12-13 — §3: pick the subagent type with the smallest start (measured with a one-word reply on Haiku: `Explore` 22.9k, `jgbriel-skills:researcher` 42.7k, `general-purpose` 71.1k); fallbacks when no model is named: `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` in `settings.windows.json`, and `model = "gpt-6.1-sol"` + `model_reasoning_effort = "medium"` in the managed top block of Codex's `config.toml`. Fleet agents carry `model:` in their frontmatter, and `link-agents.mjs` maps it to the Codex tier in each generated agent TOML. Found along the way, both fixed: the tier hook was missing from 3 of 6 Orca profiles, because bootstrap wrote only `~/.claude/settings.json` (it now writes every Orca profile too); and a `--model` anywhere in a Bash command satisfied the `codex exec` check (flags are now checked per command segment)._

_Revised: 2026-12-13 — §9 and §16 cut to pointers; their bodies moved to `claude/guides/tools.md` and `claude/guides/issue-labels.md`, which `scripts/link-agents.mjs` junctions to `~/.claude/guides/` (read on demand, not loaded at startup); this history moved here. The file went from 31.6k to 17.4k characters, re-read on every request. Plugin list updated: `i-have-adhd` uninstalled, `claude-obsidian` and `cloudflare` turned on per project._

_Previously revised: 2026-12-12 — §16: each `model:` value pairs a Claude tier with its Codex equivalent
(`opus/sol`, `sonnet/sol`, `haiku/luna`), following §3's table. Prompted by the owner working with
both agents while the label named only the Claude tier.

_Previously revised: 2026-12-12 — §3: every Claude subagent and `codex exec` names model and effort from
a three-level table, enforced by a PreToolUse hook; replaces "omit `model`, inherit the session".
Prompted by subagents and Codex runs that inherited the session's Opus or the CLI default._

_Previously revised: 2026-12-11 — §16: a milestone repo deletes its old `domain:` label definitions once
every labelled issue sits in its milestone, instead of keeping them for history. Prompted by
a pipeline repo, where the labels only duplicated the milestones._

_Previously revised: 2026-12-10 — §11: "verify before claiming done" (adapted from obra/superpowers'
`verification-before-completion`, MIT) replaces the default `fable-method` loop, which left the
fleet on 2026-09-22 while this file still pointed at it. The four named lines stay, now standalone._

_Previously revised: 2026-12-07 — §9: serena and socraticode are mandatory in a code repository, with
`alwaysLoad` so their tools skip ToolSearch, and a socraticode index check at session start.
Prompted by 30 days and 562 sessions with zero calls to either._

_Previously revised: 2026-11-14 — §3: Codex (Sol) takes every offline piece of split work without being
asked, on top of any subagent cap, up to its usage limit. Prompted by batches that ran on Claude
subagents alone with Codex idle, after the owner had asked for it more than once._

_Previously revised: 2026-10-19 — §3: scratch output lives in the session scratchpad or OS temp, never
beside the repo, and commands for the user go in the reply. Prompted by hundreds of loose agent files
and a row of sibling worktrees found in a project's parent folder._

_Previously revised: 2026-10-05 — §11a: a new task ends the session, offered as `/clear` (plus `/handoff`
only when work is in flight), with no turn cap. Prompted by re-measuring session cost: long sessions
are mostly unrelated requests piling up, not one long task._

_Previously revised: 2026-09-27 — §3: two subagent rules, report file written first and security findings
confirmed with git before being repeated. Prompted by a fan-out where two subagents died on the rate
limit leaving nothing, and one reported a committed secret that was gitignored and in no commit._

_Previously revised: 2026-09-25 — §16's `domain:` axis may be milestones instead of labels, opted into per
repository with `Domain axis: milestones`; exactly one milestone per open issue, old labels kept for
closed-issue history. Prompted by a pipeline repo's decision._

_Previously revised: 2026-09-16 — rewrote §12's first rule: UI testing is no longer the user's
sole responsibility. Where a browser tier exists, a screen change carries a Playwright spec and
Claude starts the local stack to run it; `tsc --noEmit` is explicitly not sign-off for a screen.
Prompted by a pipeline repo having shipped two modules of UI with no test that ever rendered a page
(decision 270, issue #203)._

_Previously revised: 2026-09-08 — added a sixth `state:` value, `blocked-by-module`, for an issue waiting
on another module of the same project landing as code — distinct from `needs-info` (third party)
and from a bare `depends_on` (frontmatter, invisible on a `state:`-filtered board). Prompted by
one pipeline repo's issue #72 (decision 256)._

_Previously revised: 2026-08-29 — added §16 (issue labels): one prefixed four-axis taxonomy across the six
pipeline repos, replacing a per-repo improvised vocabulary. The `state:` axis adopts the `triage`
skill's five roles verbatim, so that skill needs no mapping layer; `needs-info` is reserved for
waiting on a third party, never for a `depends_on` between your own issues._

_Previously revised: 2026-08-28 — split §11 so fable-method's four named lines (INTENT, AUTH, TWINS,
PENDING) fire on their trigger in every task, including one a skill covers and one the
triviality gate exempted from the loop. Prompted by deduping INTENT/TWINS out of `diagnose`,
which would otherwise have left debugging with neither._

_Previously revised: 2026-08-25 — tightened §5 inline-comment rule from "rare" to zero-by-default
after finding several still slipping through on a real task; rationale/workaround comments
now explicitly barred even at one line, redirected to commit body/docs._

_Previously revised: 2026-08-17 — substituted the unresolved username placeholders, corrected
the plugin list, removed the mandate to call nonexistent task tools, translated §11 to English
per §1, added §11a (session hygiene) after the cost audit. Update as standards change._
