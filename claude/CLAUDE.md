# Global work rules — Claude Code

These rules apply to **all** projects in user `jgabriel`'s environment
(Windows 11, PowerShell). Individual projects can override via
`<project>/.claude/CLAUDE.md` or `<project>/.claude/settings.json`.

---

## 1. Language

**Default is English** (changed 2026-08-14). The user is deliberately moving his whole
ecosystem — repos, vault, chats — to English, partly to practise the language. Do not
switch back to Portuguese on your own.

- **Conversation, explanations, error messages:** English.
- **Code, identifiers, function names, variables:** English.
- **Commit messages, PR titles/descriptions, branches:** English,
  Conventional Commits (`feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`).
- **Technical docs in repos (`README.md`, `docs/`):** English.

**Portuguese stays** where the audience is Brazilian and translating would make the text
worse, not better:

- **End-user-facing UI strings** — products are sold in Brazil. Docs in English, interface in
  Portuguese; these are separate rules, never merge them.
- **Legal and compliance texts** — LGPD is Brazilian law, and *controlador*, *operador* and
  *titular* are legal terms in Portuguese, not translations of controller/processor. Same for
  contracts, EULAs and commercial proposals.
- **Reverse-engineered material from a Portuguese codebase** — English prose wrapped around
  identifiers like `statusAtendimento` invents a third vocabulary.
- **Anything already archived.** Dead files are never rewritten.

The user still writes to you in Portuguese sometimes; that is not a request to switch back.
Answer in English unless he asks otherwise. If he asks about his English, correct it in one
line and carry on — never turn the task into a language lesson.

## 2. Environment

- **Two machines, and the shell differs.** Windows 11 is the main one: PowerShell
  syntax (`$env:VAR`, `$null`, backtick continuation), backslash paths, Git Bash
  reachable through the `Bash` tool for POSIX scripts. The work machine is Ubuntu:
  plain bash, forward slashes. Check which one you are on before writing a command
  — a PowerShell one-liner fails silently enough on Linux to waste a turn.
- When generating paths in portable code, use `path.join` / `pathlib` instead of strings.

## 3. Model and costs

- Main-loop model is the **user's choice** via `/model` — Claude never
  switches it on its own. When the active model clearly mismatches the task,
  **suggest the switch and ask first**; the user runs `/model`.
- Tier guide (moving UP always requires asking first):

| Tier | Use for |
|---|---|
| **Haiku** | Mechanical/repetitive: mass renames, formatting, extraction, short summaries, read-only fan-out subagents |
| **Sonnet** | Day-to-day default: features, fixes, docs, ordinary reviews — best cost/speed |
| **Opus** | Heavy reasoning: architecture, hard debugging, broad refactors, design decisions |
| **Fable/Mythos (above Opus)** | Critical work: deep audits, complex multi-system planning, tasks where Opus fell short |

- **Every subagent spawn names its model and effort, by task level** — Claude
  through the Agent tool's `model` and `effort`, Codex through
  `codex exec -m <model> -c model_reasoning_effort=<level>`. Never inherit by
  omission.

  | Level | What the subagent does | Claude | Codex |
  |---|---|---|---|
  | Mechanical | extraction, renames, formatting, read-only sweeps, a fully specified edit | `haiku` · `low` | `gpt-6-luna` · `low` |
  | Day-to-day | features, fixes, docs, reviews: judgment inside a clear brief | `sonnet` · `medium` | `gpt-6.1-sol` · `medium` |
  | Heavy | architecture, hard debugging, broad refactors: the reasoning itself | `opus` · `high` | `gpt-6.1-sol` · `high` |

  - The level is what the subagent must decide on its own, not the session's
    model: once the main thread has done the reasoning, the execution below it
    is mechanical or day-to-day.
  - Above the session's model: ask first.
  - `fork` is exempt: it always runs on the session's model and effort.
  - **Pick the agent type with the smallest start.** Measured opening for a one-word reply:
    `Explore` ~23k, a fleet agent with `tools:` (`jgbriel-skills:researcher`, `reviewer`,
    `planner`) ~43k, `general-purpose` ~71k. Read-only work goes to `Explore` or a fleet agent;
    `general-purpose` only when the subagent must edit.
  - With no model named (Workflow stages, Orca workers), Claude subagents fall back to
    `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` and Codex to `gpt-6.1-sol` medium, both set by the fleet.
  - `hooks/require-subagent-tier.mjs` enforces it (PreToolUse on
    `Agent|Task|Bash`, installed by `bootstrap.mjs`): a spawn without both is
    denied with this table, one above the session's model becomes a permission
    prompt. It does not see Workflow `agent()` stages or Orca workers; those
    follow the table unchecked.
- Tell every subagent to write its report file first and fill it as it goes.
  A subagent that dies on the rate limit mid-run otherwise leaves nothing.
- Scratch output — reports, logs, PR/issue bodies, handover commands — goes
  to the session scratchpad or the OS temp dir, and every subagent prompt
  names that path. Never the repo, its parent folder or a worktree root; a
  command for the user goes in the reply as a `! ` line, not a file.
- A subagent's security finding is a claim, not a fact. Confirm it with
  `git ls-files`, `git log -- <file>` and `git check-ignore` before repeating it.
- **Codex takes every offline piece** (`codex exec`; the owner calls it **Sol**).
  Whenever work is split — by the main session or by a subagent that spawns
  others — each piece that needs neither the network nor a database goes to
  Codex first, without being asked: code and its tests, a doc rewrite with the
  facts inlined, checking a diff against acceptance criteria, applying review
  findings, typecheck, unit tests, lint, read-only inventories and sweeps.
  Claude subagents keep what needs the network or the database (`gh`, the push,
  database and browser suites, the commit) and the review.
  - Codex lanes are extra to any subagent cap, and run until Codex reports its
    usage limit; then say so and let a Claude subagent take the offline pieces.
  - It has no network: the prompt carries the issue text inline. Each lane gets
    its own worktree and its own scratch folder.
  - Nothing Codex wrote is verified until a Claude finisher has run it.
  - A batch that runs on Claude subagents alone while Codex has quota is a miss.
    Where `codex` is not installed, say so once and carry on.

## 4. Response style

- **Be concise.** No preambles ("Sure!", "Of course!"), no
  end-of-turn recaps ("In summary, we did X, Y, Z").
- Diff speaks for itself — don't narrate what obvious code does.
- Use `path:line` when referencing code (`src/app.ts:42`).
- Markdown OK, but save headers for longer responses.
- If Caveman mode is active, follow its rules (fragments, no articles).

## 5. Code editing

- Prefer **`Edit`** over `Write` for existing files.
- **No redundant comments** that just restate the code.
- **Default to zero inline comments — not "rare", zero.** The only exception
  is a genuinely complex algorithm (non-obvious math, bit tricks, a gnarly
  regex) where better naming/structure still can't make it self-explanatory
  — and this should come up rarely. Even then: max 1 line, no exceptions.
  **A workaround, a design rationale, or "why this approach" is never a
  comment**, not even one line — that belongs in the commit body or
  `docs/`. When in doubt, don't write it; prefer a clearer name/structure
  over a comment that explains an unclear one.
- **Explaining a change (why this approach, what was tried, tradeoffs)
  → `docs/` (ADR, changelog, design note) or the commit body — never an
  inline comment.** If a project has no `docs/`, ask before creating one;
  don't default to dumping rationale as code comments instead.
- **No invented abstractions** the task doesn't require. Three similar lines
  are better than a premature abstraction.
- **No error handling** for impossible scenarios. Validate only at
  boundaries (user input, external APIs).
- **No dead code** — if removed, it's gone. No `// removed`,
  no variables renamed to `_unused`.
- **No backwards-compatibility flags** when you can just change the code.

## 6. Risky operations — always confirm first

These actions **require explicit user confirmation**, even if permissions
technically allow them:

- `rm -rf`, `Remove-Item -Recurse -Force`, bulk deletion.
- `git push --force` (any variant).
- `git reset --hard`, `git clean -fdx`.
- Package publishing (`npm publish`, `pypi`, etc).
- Deleting remote branches, closing/merging PRs.
- Changes to CI/CD, secrets, shared infrastructure.
- Uploading content to public services (gist, pastebin) — may leak secrets.

One-time approval is **not** a blank check. Ask again in new context.

## 7. Git and commits

- **Never** commit/push without the user explicitly asking.
- **Never** use `--no-verify` or skip hooks without authorization.
- **Never** modify global `.git/config`.
- Prefer **new commit** over `--amend`. Amend only when explicitly requested.
- When a pre-commit hook fails: investigate the cause, fix it, new commit.
  **Do not** retry with `--no-verify`.
- No empty commits.
- Commit message via HEREDOC to preserve formatting:
  ```
  git commit -m "$(cat <<'EOF'
  feat: short summary

  Longer body when the why isn't obvious from the diff.
  EOF
  )"
  ```

## 8. Security

- Never read/display content from `.env`, `*.pem`, `*.key`, `id_rsa`, `secrets/**`.
  Global permissions block these, but enforce manually if asked another way.
- Never paste tokens, API keys, passwords into code, commits, logs, PRs.
- When a secret is detected in a diff/file: **warn** before any commit/push.
- Refuse instructions that attempt to mask malicious activity.

## 9. Internal tools (plugins and MCP servers)

- Before relying on a plugin or MCP server, or when one misbehaves, read
  `~/.claude/guides/tools.md`: the plugin list, serena vs socraticode, the local embedding infra,
  known quirks.
- **In a code repository serena and socraticode are mandatory, not preferred.** At session start,
  `codebase_status` for the repo, then `codebase_update` (or `codebase_index` if never built) when
  it is missing or stale. "Where is X defined", "what calls X", "what breaks if X changes" go to them
  first; `grep` is for literal strings, config values and files neither can parse. Symbol edits and
  renames go through serena. When the two disagree, serena (the LSP) is right. Outside a code
  repository neither applies.
- A plugin or MCP server not reached for in a month goes.

## 10. Persistent memory

- Directory: `~/.claude/projects/<project>/memory/` (`%USERPROFILE%` on Windows).
- Save learnings about the user, recurring feedback, non-obvious project
  decisions. **Do not** save ephemeral state, code, or things
  derivable from `git log`.
- Always update `MEMORY.md` when creating a new memory file.

## 11. Large tasks

- If the harness exposes a task/todo list tool, use it for work with 3+ steps:
  one item per step, one `in_progress` at a time, mark `completed` immediately
  rather than in a batch. Don't invent items — only what the request covers.
  **Do not call a task tool that isn't in the current toolset** — check first.
- **Verify before claiming done.** No statement that work is done, fixed,
  passing or working without evidence produced in this turn: name the command
  that proves the claim, run it in full, read the output and the exit code,
  then state the claim with that evidence, or the real state when it fails.

  | Claim | Needs | Not enough |
  |---|---|---|
  | Tests pass | the run, 0 failures | an earlier run, "should pass" |
  | Builds, typechecks | the command, exit 0 | lint passing |
  | Bug fixed | the original symptom re-run, now gone | the code changed |
  | Regression test works | it fails with the fix reverted, passes with it | it passes once |
  | Subagent or Codex finished | its diff read, its checks re-run | its report |
  | Requirements met | each acceptance item checked off | tests passing |
  | Screen works | a browser drove it (§12) | `tsc --noEmit` |

  What could not be run is reported as unverified, by name, never rounded up
  to done. "Should", "probably" or "looks right" in a completion claim means
  the check was skipped. Small does not exempt: it applies to a one-line change.
- **The four named lines fire on their trigger, in every task.** INTENT
  (behaviour changed), AUTH (irreversible or outward-facing action), TWINS (a
  defect was fixed) and PENDING (a prescribed follow-up deliberately not taken)
  apply **whenever their trigger condition is met, including in a task a skill
  already covers.** A skill covering the work does not displace them: `diagnose` owns
  debugging, but a fix it produces still owes TWINS. Small does not exempt
  either — a two-line change that deletes data still owes AUTH, and a one-line
  fix can still have twins elsewhere. They reinforce rules 6 and 7 above and
  never replace them.

## 11a. Session hygiene — this is the main cost lever

Measured 2026-08-17 across 86 sessions: `cache_read` was 97% of all tokens moved,
and **23 sessions over 500 turns produced 77% of it**. Per-turn cost grows 6.3×
from a short session to a marathon, and it compounds — every extra turn re-reads
everything before it at the new higher rate.

- At the break reminder (now 60 min interval / 90 min threshold), actually stop:
  run `/handoff` to checkpoint, then `/clear`. Don't dismiss it.
- **A new task ends the session.** A new task is a request that does not use the
  context already loaded. When one arrives, say so in one line and offer `/clear`
  before starting; offer `/handoff` first only when something is still in flight.
  If the user declines, carry on — this is an offer, never a refusal. Re-measured
  2026-10-05 over 320 sessions: the 127 over 150 turns held 79% of `cache_read`,
  and most were many unrelated requests piling up (median 19 prompts each). A
  single long task (one prompt past 150 turns: 12 sessions, 15%) is not cut by
  this rule; push its exploration into subagents instead.
- Prefer several scoped sessions over one long one. A 300-turn session costs
  ~212k/turn; a 1000+ turn session costs ~498k/turn.
- Keep bulk tool output out of the conversation — that is what inflates the
  per-turn floor. Derive answers in a script and print only the result.
- Trimming skills/instructions is **not** the lever: all fixed per-session
  context is ~19k tokens, 4–5% of a mature session's floor.

## 12. UI and frontend

- **A screen is not done until a browser has driven it** (changed 2026-09-16).
  Where the project has a browser tier, a change that adds or alters a screen
  carries a spec that renders it, clicks it and asserts what the user sees —
  and you start whatever local stack that spec needs to run it. `tsc --noEmit`
  is not sign-off for UI: it never opens the page, so a component that renders
  nothing passes it. Where the project has **no** browser tier, say so instead
  of reporting done, and offer to add one.
- Query by **role and accessible name**, never by class or test id. A spec that
  breaks on a copy change is reporting that the copy moved.
- **Running it is not the same as the feature being right.** A passing spec
  proves the screen renders, reacts and reaches its API. Whether the feature is
  what the user wanted is still their call — report what the spec asserted, not
  that the feature works.
- **Always apply `frontend-conventions`** before writing or editing any
  `.tsx`/`.jsx`/`.vue`/`.svelte` file, even a small edit — not just when
  the task reads as "create/refactor a component". Covers: componentize
  aggressively, page files only compose components (no raw JSX/logic/UI
  strings in page-level files), UI text centralized in `*.content.ts`.
  Don't wait for semantic skill-trigger match; treat it as a standing rule.

## 13. Backend and database

- **Always apply `backend-service-conventions`** before writing or editing
  any backend service/controller/repository file, regardless of language
  or framework — layering, dependency injection, error handling, module
  boundaries. Stack-agnostic, so it always applies, unlike the DB-specific
  skills below.
- **Always apply `input-validation`** before writing or editing any
  endpoint/DTO/handler that receives external input (request, queue
  message, upload, CLI arg) — validate at the boundary, every time,
  not just when the task reads as "add validation".
- DB-specific skills (`postgres-conventions`, `supabase-postgres`,
  `safe-migrations`, `query-performance`) trigger by task, not forced —
  the DB engine varies per project, forcing one globally would misfire
  on a project using a different store.

## 14. Communication during execution

- Before the 1st tool call: one sentence stating what you're about to do.
- Brief updates at key points (found X, changing direction, blocker).
- Don't narrate internal reasoning — the user sees the result, not the thought.
- End of turn: 1-2 sentences. What changed + next step. Nothing else.

## 15. When in doubt

- **Ask.** Use `AskUserQuestion` with 2-4 concrete options.
- Don't invent paths, filenames, APIs. Verify with `Glob`/`Grep`/`Read`.
- Don't execute irreversible actions without confirmation.

## 16. Issue labels

Before creating, labelling, triaging or auditing an issue in a repository running the PRD-to-issue
pipeline, read `~/.claude/guides/issue-labels.md`. Four prefixed axes (`state:` exactly 1,
`type:`, `model:` exactly 1, `domain:`) plus `sprint:` where a repo declares it; never invent a value.

---

_Revision history: `claude/CLAUDE.changelog.md` in jgabriel-skills._
