# Claude Code — Structure and Configuration

> Behaviour rules: [CLAUDE.md](CLAUDE.md) · Recipes: [WORKFLOWS.md](WORKFLOWS.md) · Cheat sheet: [GUIDE.md](GUIDE.md)
> This file documents **where everything lives** and **how it connects**.

---

## 1. Two machines, five plugins

The fleet ships as five plugins. Nothing is hand-copied into `~/.claude/`.
Marketplace installation resolves skills, agents and hooks into versioned copies under
`~/.claude/plugins/cache/jgbriel/<plugin>/<version>/`.

This holds on both machines — Windows (main) and Ubuntu (work). The only thing
that differs between them is the absolute paths.

**What stays in `~/.claude/` and never in this repo** — machine state and secrets:

| Item | What it is |
|---|---|
| `settings.json` | Active config: permissions, model, statusLine, enabled plugins |
| `settings.local.json` | Personal permission overrides |
| `.credentials.json` | Tokens — **never read, never display** |
| `history.jsonl`, `sessions/`, `projects/`, `shell-snapshots/`, `plans/`, `tasks/` | Runtime and session state |
| `plugins/` | Cache of installed plugins, managed by the CLI |

**The old layout.** Before the plugin, `~/.claude/{skills,agents,commands,hooks}`
were symlinks into a clone of this repo. Both machines are long past it and the
migration script is gone; a machine that still has those dangling links is fixed
by deleting them and running `node scripts/bootstrap.mjs`.

---

## 2. Skills

Generated from the tree by `scripts/gen-inventory.py` — do not edit by hand.

<!-- inventory:skills:start -->
**94 skills**, across 12 category folders:

<details><summary><code>backend</code> — 6 skills</summary>

| Skill | What it is for |
|---|---|
| `api-design` | Applies stack-agnostic REST API design conventions — resource naming, HTTP verbs, status codes, error envelope, version… |
| `backend-service-conventions` | Framework-agnostic conventions for backend service structure — layering (controller/service/repository), dependency inj… |
| `background-jobs` | Designs asynchronous background work — job queues, retry/backoff policies, idempotency keys, dead-letter handling — ind… |
| `caching-strategy` | Applies stack-agnostic caching strategy — layers (client, server, CDN), invalidation policy, cache-aside vs write-throu… |
| `input-validation` | Validates untrusted input at every system boundary — API requests, queue messages, uploads, CLI args — via schema defin… |
| `rate-limiting` | Stack-agnostic rate limiting and throttling — token bucket vs sliding/fixed window algorithms, where to enforce limits … |

</details>
<details><summary><code>career</code> — 3 skills</summary>

| Skill | What it is for |
|---|---|
| `cv-sync` | The resume pipeline — edit the canonical .tex files, recompile, distribute to the site and the vault, commit, and verif… |
| `job-description-analyzer` | Analyzes a job posting against the user's profile — mandatory requirements separated from nice-to-have, a fit score, ga… |
| `resume-tailor` | Adapts the resume to a specific posting without inventing anything — reorders skills, rewrites bullets into the languag… |

</details>
<details><summary><code>core-loop</code> — 23 skills</summary>

| Skill | What it is for |
|---|---|
| `branch` | Creates a new branch from an up-to-date main/master and switches to it. |
| `codebase-design` | Shared vocabulary for designing deep modules. |
| `codebase-memory` | Use the codebase knowledge graph for structural code queries. |
| `commit` | Writes a Conventional Commits message from the staged diff. |
| `diagnose` | Diagnosis loop for hard bugs and performance regressions. |
| `diff` | Summarized diff against a ref (branch, sha, HEAD~N). |
| `discuss` | Develop an idea through structured discussion — one decision at a time, down a decision tree, until intent, audience, s… |
| `domain-modeling` | Build and sharpen a project's domain model and ubiquitous language. |
| `grill-me` | Grill the user relentlessly about a plan, decision or idea that already exists, working the design tree in rounds until… |
| `handoff` | Compact the current conversation into a handoff document for another agent to pick up. |
| `implement` | Implement planned work — a plan, PRD, issue or agreed task. |
| `map` | Map of a directory — one line per file with its detected responsibility. |
| `plan` | Produce an implementation plan — ordered steps, explicit dependencies, mechanical proofs, risks and exit criteria. |
| `pr-acceptance` | Work a PR from either end — `accept` judges whether it delivers what was asked (issue/spec, description and discussions… |
| `research` | Investigate a question or topic against primary sources and the repo's own history, then capture verified findings as a… |
| `review` | Code review of the current diff via the reviewer agent. |
| `scope` | Breaks a task into independent vertical slices — each slice demoable end-to-end. |
| `status` | Quick snapshot of repo state — branch, ahead/behind, staged, unstaged, untracked, last commit. |
| `sync` | Syncs the current branch with its remote — fetch, pull rebase, final status. |
| `undo` | Undoes the last commit with a soft reset — keeps the changes staged, removes only the commit. |
| `where` | Locates where a symbol, function, class or string is defined and used. |
| `why` | Historical context for a line or range — git blame + log + the last commit that touched it. |
| `wip` | Quick WIP commit to save progress. |

</details>
<details><summary><code>data</code> — 6 skills</summary>

| Skill | What it is for |
|---|---|
| `backup-restore` | Explains backup strategy and restore testing for relational databases — the daily encrypted off-provider dump, RPO/RTO,… |
| `postgres-conventions` | Apply Postgres best practices — schema design, indexes, RLS policies, SQL queries, connection pooling. |
| `query-performance` | Diagnoses slow SQL queries by reading execution plans and picking the right index strategy — composite, partial, coveri… |
| `safe-migrations` | Explains zero-downtime schema migrations for relational databases — expand-contract pattern, batch data backfills, lock… |
| `seed-data` | Explains reproducible seed data per environment — determinism, idempotency, dependency ordering, and masking real data … |
| `supabase-postgres` | Apply Postgres conventions through the Supabase client — column selection, single vs maybeSingle, range pagination, RPC… |

</details>
<details><summary><code>delivery</code> — 8 skills</summary>

| Skill | What it is for |
|---|---|
| `docs-writing` | Technical documentation style guide and the docs/ layout — README, the docs/ tree (product, architecture, engineering, … |
| `estimation` | Applies effort-estimation technique to any deliverable, technical or not — task decomposition, three-point estimation (… |
| `incident-postmortem` | Runs a blameless incident postmortem — timeline with timestamps, impact, root cause (5 whys), and corrective actions wi… |
| `proposta-comercial` | Turns a client briefing into a freelance commercial proposal — closed scope (included and excluded), deliverables, sche… |
| `to-issues` | Break a plan, spec, or PRD into independently-grabbable issues on the project issue tracker using tracer-bullet vertica… |
| `to-prd` | Turn the current conversation into a PRD and publish it to the project issue tracker — no interview, just synthesis of … |
| `triage` | Move issues and external PRs through a state machine of triage roles — categorise, verify, grill if needed, and write a… |
| `wish` | Capture, enrich and organise future ideas in a project's wishlist file, before they become tracked work. |

</details>
<details><summary><code>devops</code> — 13 skills</summary>

| Skill | What it is for |
|---|---|
| `ci-cd-pipeline` | Defines the CI jobs (checks, tests, browser, sonar, mutation), where they run (self-hosted runner for private repos, Gi… |
| `container-conventions` | Defines multi-stage Docker builds, minimal base images, non-root users, .dockerignore, layer cache ordering, and docker… |
| `environment-config` | Environment-based configuration conventions — .env.example, startup-time env validation (fail fast, not mid-request; t3… |
| `error-tracking` | Apply production error tracking patterns — unhandled exception capture, contextual metadata, release/version tagging, t… |
| `health-checks-metrics` | Apply health check (readiness vs. |
| `land-prs` | Lands a backlog of open pull requests in conflict-aware rounds, minimizing expensive push and CI cycles. |
| `project-deploy` | Deploys a project by following its runbook (docs/engineering/runbook.md in the repo) — a step-by-step checklist, confir… |
| `resolving-merge-conflicts` | Resolves the conflicts of a merge or rebase already in progress — reads the original intent of each side before choosin… |
| `rollback-runbook` | Defines a deploy-tool-agnostic rollback runbook — reverting a code deploy (blue-green/canary/previous artifact), why re… |
| `setup-pre-commit` | Set up a repo's git hooks with Husky — lint-staged running Oxlint and Oxfmt plus a typecheck on pre-commit, the full te… |
| `ship-pr` | Take one issue and branch through PR creation, review, CI and merge. |
| `stack-scaffold` | Scaffold a new project on the user's default stack — a system (Bun + Turborepo, Next 16 on Cloudflare via OpenNext, an … |
| `structured-logging` | Apply structured (JSON) logging practices — log levels, request/tenant correlation IDs, context propagation, and what m… |

</details>
<details><summary><code>frontend</code> — 10 skills</summary>

| Skill | What it is for |
|---|---|
| `accessibility-audit` | Guides accessibility (a11y) auditing — automated tooling (axe-core) wired into CI as a floor not a substitute for manua… |
| `client-state-management` | Defines the boundary between server state, local UI state, and URL state as an architecture decision independent of sta… |
| `design-md-library` | Sources a ready-made brand DESIGN.md from VoltAgent/awesome-design-md (134 analysed design systems such as Linear, Stri… |
| `error-ux` | Defines client-side error handling — render error boundaries that isolate failure without crashing the whole tree, the … |
| `forms-validation` | Defines form validation as a single schema shared between client and server, with Brazilian document masks (CPF, CNPJ, … |
| `frontend-conventions` | Conventions for WRITING new frontend code — component structure and extraction, page files that only compose components… |
| `react-best-practices` | React 18 + Vite performance rules — bundle size, re-renders, waterfalls, subscriptions. |
| `supabase-hooks` | Client data layer for Supabase + TanStack Query — custom hooks, mutations, queries, real-time subscriptions, error hand… |
| `tanstack-query-patterns` | Client data layer with TanStack Query 5 + Axios — service pattern, module-prefixed query keys, mutations, cache invalid… |
| `web-perf` | Measures web performance on a running page through the Chrome DevTools MCP — Core Web Vitals (LCP, INP, CLS), FCP, TBT … |

</details>
<details><summary><code>meta</code> — 4 skills</summary>

| Skill | What it is for |
|---|---|
| `skill-audit` | Audit Claude Code skills against the fleet's reference implementation — a mechanical sweep first, then criterion-by-cri… |
| `skill-sync` | Sync the skill fleet against its upstreams — mattpocock/skills and lucasmonstrox/utevo-lux — diffing repo vs upstream, … |
| `wizard` | Generates an interactive bash wizard for setup steps only a human can do — dashboards, credentials, CI secrets, one-off… |
| `writing-great-skills` | Reference for writing and editing skills well — the vocabulary and principles that make a skill predictable. |

</details>
<details><summary><code>quality</code> — 4 skills</summary>

| Skill | What it is for |
|---|---|
| `code-reviewer` | Stack-specific review checklist for React + TanStack Query + Supabase multi-tenant apps — hook architecture, RLS/tenant… |
| `e2e-testing` | Guides writing reliable browser tests (Playwright, `.browser.ts`) — one spec per screen with an axe accessibility floor… |
| `integration-testing` | Guides writing integration and API end-to-end tests against real dependencies — a disposable database instead of mocks … |
| `tdd` | The red-green-refactor loop and what makes a test survive a refactor — behavior through the public interface, the seam … |

</details>
<details><summary><code>security</code> — 6 skills</summary>

| Skill | What it is for |
|---|---|
| `auth-patterns` | Authentication and authorization patterns — OTP/password/OAuth/OIDC flows, session vs JWT, RBAC/ABAC, MFA, token refres… |
| `dependency-audit` | Audits third-party dependencies for security and maintainability — lockfile discipline, upgrade cadence (automatic patc… |
| `lgpd-checklist` | LGPD compliance checklist for projects handling personal data — data inventory, legal basis, retention/anonymization, d… |
| `multi-tenant-isolation-audit` | Audits multi-tenant systems for cross-tenant data leakage — missing isolation filters, privileged-role bypass (service_… |
| `secrets-management` | Manage secrets and sensitive config across environments and CI — classify sensitive vs. |
| `security-review-checklist` | An OWASP-style sweep of a PR or release — injection, XSS, SSRF, IDOR, CSRF, insecure deserialization — as an explicit c… |

</details>
<details><summary><code>tcc</code> — 8 skills</summary>

| Skill | What it is for |
|---|---|
| `tcc-auditoria-banca` | Simulates the written report an examining board issues on a finished TCC (Brazilian undergraduate thesis) — grade per c… |
| `tcc-defesa` | Builds the defense presentation for the SyncClass TCC out of the written chapters — narrative arc, slide-by-slide scrip… |
| `tcc-fragmentos` | Captures raw TCC material — reading notes, technical decisions, quotations, loose ideas — into a fragments file, before… |
| `tcc-grill` | Academic interrogation of the SyncClass TCC — challenges hypotheses, methodology, scope, bibliographic gaps and the val… |
| `tcc-rascunho` | Turns raw fragments into a formal TCC section, paragraph by paragraph, applying ABNT/FEPI norms, impersonal voice and c… |
| `tcc-revisao-impessoal` | Final sweep of a TCC chapter looking for first person, academic clichés, informality, weak vocabulary, orphan citations… |
| `tcc-revisar` | Academic review of a TCC chapter through the tcc-orientador agent. |
| `tcc-status` | Snapshot of SyncClass TCC progress — status of each chapter (1-10), what is pending, next steps. |

</details>
<details><summary><code>vault</code> — 3 skills</summary>

| Skill | What it is for |
|---|---|
| `obsidian-vault` | Creates, searches and links notes in the personal Obsidian vault following the wiki conventions — folder structure, wik… |
| `project-kickoff` | Orchestrates a project from scratch — idea to spec, design system and implementation plan — invoking each phase's skill… |
| `project-planner` | Scaffolds a project's wiki pages in wiki/Projects/ — index.md with frontmatter, subpage stubs and ADRs — from a directi… |

</details>
<!-- inventory:skills:end -->

A new skill only exists once its path enters exactly one entry's `skills` list in
`.claude-plugin/marketplace.json`. A loose folder under `skills/` is never discovered
on its own. Check registered skills with `claude plugin details`.

### Plugin split

`.claude-plugin/marketplace.json` contains five full manifests with `strict: false`.
All five entries share version `1.1.1`; bump their versions together for releases.

| Plugin | Contents |
|---|---|
| `jgbriel-skills` | 32 skills: all of `core-loop/`, plus `obsidian-vault`, `to-issues`, `to-prd`, `triage`, `wish`, `ship-pr`, `land-prs`, `resolving-merge-conflicts` and `docs-writing`; both hooks and all four agents, including `tcc-orientador` |
| `jgbriel-dev` | 42 skills: backend, data, frontend, quality, security and the remaining devops skills |
| `jgbriel-vault` | 8 skills: `project-kickoff`, `project-planner`, career skills, `estimation`, `proposta-comercial` and `incident-postmortem` |
| `jgbriel-tcc` | 8 TCC skills |
| `jgbriel-meta` | 4 meta skills |

Core uses `source: "./"` and skill paths `./skills/<category>/<name>`.
The other four use `source: "./skills"` and paths `./<category>/<name>`.
A plugin root that contains `agents/` auto-loads every agent there. Using `./skills`
for non-core plugins prevents duplicate agents. Folders stay where they are.
Register each new skill in exactly one entry.

Skill names use their entry's namespace: `jgbriel-dev:tdd`, `jgbriel-tcc:tcc-grill`
and `jgbriel-skills:<name>` for core.

Keep `jgbriel-skills` enabled. Set the other four plugins to `false` in the user
`settings.json` `enabledPlugins`. Enable each needed plugin in the repository's committed
`.claude/settings.json`, for example `"jgbriel-dev@jgbriel": true` under `enabledPlugins`.
Worktrees inherit that setting.

Codex links core skills globally into `~/.agents/skills/` from the marketplace manifest.
Run `node scripts/link-agents.mjs --repos <dir>` to link enabled non-core plugins into
`<repo>/.agents/skills/`, using the same committed `.claude/settings.json`. Repeat
`--repos` for more directories. A directory can be a repository or a parent scanned
up to four levels deep; dot-folders and `node_modules` are skipped, and discovery
stops at each repository. Git’s `info/exclude` gets `/.agents/skills/` once when
skills are wanted; `.gitignore` stays untouched. Owned stale links are pruned;
foreign links and real folders stay. Without `--repos`, repository linking is skipped.
`--dry-run` previews both scopes without writes. Doc tooling still globs `skills/*/*/SKILL.md`.

---

## 3. Agents

<!-- inventory:agents:start -->
**4 agents** — they run in an isolated subagent:

| Agent | What it is for |
|---|---|
| `planner` | Breaks a task or feature into an ordered implementation plan with explicit dependencies, risks, and exit criteria. |
| `researcher` | Read-only code locator and codebase mapper. |
| `reviewer` | Diff and code reviewer. |
| `tcc-orientador` | Academic reviewer playing a severe TCC advisor. |
<!-- inventory:agents:end -->

---

## 4. Hooks — plugin components

The `jgbriel-skills` entry in `.claude-plugin/marketplace.json` declares both hooks.
Installing core connects them without manual hook wiring in `settings.json`.
The path uses a normalised
`${CLAUDE_PLUGIN_ROOT}` (Git Bash's `/c/...` becomes `c:/...`), so it runs on both
platforms.

| Hook | Fires on | Job |
|---|---|---|
| `guard-dangerous-bash.mjs` | `PreToolUse` (matcher `Bash`) | Blocks a catastrophic command that would slip past the allowlist — `exit 2` + stderr stops the tool call |
| `printf '\a'` | `Stop` | Beep when finished. It used to be a `.ps1` pinned to one machine; now it is one line |

### What the guard blocks, and what it deliberately does not

It matches the command's **text**, which made it refuse two things that are not
dangerous at all:

- **`rm -rf` against any absolute path.** Deleting one versioned plugin cache
  directory is not deleting a system path. It now blocks only a target one or two
  segments deep — `/`, `/etc`, `/home/user` — plus `~`, `$HOME` and `*`. Anything
  deeper is ordinary work.
- **A dangerous command written as data.** Documenting `permissions.deny` through
  `cat > file <<'EOF'` was refused as though the text ran. Heredoc bodies are now
  stripped before matching — **except** when the heredoc feeds `bash`, `sh`, `zsh`
  or `ksh`, where the body really is executed and stays under inspection.

`scripts/test_guard_bash.mjs` holds both halves: what must still be blocked, and
the real commands that used to be refused. The second half matters more — a guard
that cries wolf teaches people to route around it.

---

## 5. Third-party plugins

They come from external marketplaces, not from this repo, and live in
`~/.claude/plugins/`.

| Plugin | Marketplace | What it adds |
|---|---|---|
| `caveman` | `JuliusBrussee/caveman` | Compressed answer mode + the `caveman:*` skills and the `cavecrew-*` agents |
| `ponytail` | `DietrichGebert/ponytail` | YAGNI mode: the laziest solution that works, with `/ponytail-review`, `-audit`, `-debt` |
| `context-mode` | `mksglu/context-mode` | The `ctx_*` tools — processes large output outside the conversation, into a persistent FTS5 base |
| `jgbriel-skills` | `jgbriel` (this repo) | The whole fleet |
| `cloudflare` | `anthropics/claude-plugins-official` | Cloudflare's skills and MCP server (Workers, D1, R2, KV, DNS) |
| `hostinger` | `anthropics/claude-plugins-official` | Hostinger's MCP server (hosting, domains, VPS) |

Registered marketplaces: the three above, `jgbriel` and
`anthropics/claude-plugins-official`. `claude plugin marketplace list` shows the
machine's real state.

The namespace in a name (`caveman:cavecrew-builder`) marks it as coming from a
plugin. Each one's commands are in [GUIDE.md](GUIDE.md).

The first two are **behaviour modes**, not tools: they activate through a
`SessionStart` hook and hold for the whole session until `stop caveman` /
`stop ponytail`. Caveman governs how the text comes out, ponytail governs what
gets built — which is why the two run together without conflict.

---

## 6. MCP servers

**`.mcp.json` is only read from a project's root.** There is no
`~/.claude/.mcp.json`; a user-scope server lives in `~/.claude.json`, registered
by `claude mcp add -s user <name> -- <cmd>`.

`claude/.mcp.json` here is a project-scope template with `${VAR}` placeholders —
copy it into the root of whichever project needs it.

| Server | Command | What it is for |
|---|---|---|
| `codebase-memory-mcp` | `~/.local/bin/codebase-memory-mcp` | Knowledge graph over the code: `search_graph`, `trace_path`, `query_graph`. User scope. **Linux and macOS only** — the release has no Windows build |
| `serena` | `serena start-mcp-server --context=claude-code --project-from-cwd` | Retrieval and editing **at the symbol level** through a language server — what grep cannot give. [oraios/serena](https://github.com/oraios/serena) |
| `github` | `npx @modelcontextprotocol/server-github` | Needs `GITHUB_PERSONAL_ACCESS_TOKEN` in the environment |
| `supabase` | `npx @supabase/mcp-server-supabase@latest --read-only` | Needs `SUPABASE_ACCESS_TOKEN`; read-only by explicit flag |

`codebase-memory-mcp` and `serena` overlap on purpose: the graph answers "who
calls what" over an index that was already built, serena answers about the file as
it is right now through the LSP. When they disagree, the LSP is right.

Installing serena, without piping an installer into the shell (denied by
`permissions.deny`):

```bash
uv tool install -p 3.13 serena-agent   # installs serena, serena-agent, serena-hooks
serena setup claude-code               # registers the MCP at user scope
```

`serena setup` issues the `claude mcp add --scope user` itself — do not assemble
that command by hand. `--project-from-cwd` makes the server take the project from
the directory the session opened in. `uv` itself came from the GitHub release
tarball, extracted into `~/.local/bin`.

Serena's optional hooks are configured in `~/.claude/settings.json`, all four with
absolute paths so they do not depend on PATH. `scripts/bootstrap.mjs` merges them
for you; the table is what it writes:

| Event | Command | Job |
|---|---|---|
| `SessionStart` | `serena-hooks activate` | prompts the agent to activate the project |
| `PreToolUse` (matcher `""`) | `serena-hooks remind` | nudges toward the symbolic tools after too many consecutive `grep`/`read_file` calls |
| `PreToolUse` (matcher `mcp__serena__*`) | `serena-hooks auto-approve` | auto-approves Serena's own tool calls |
| `SessionEnd` | `serena-hooks cleanup` | clears the session's hook data |

They live in `settings.json`, not in this repo, because that file is machine state
— see §1. That is also why the bootstrap merges instead of overwriting: it adds
only entries whose command is absent, and leaves every other hook alone.

### Outside Claude Code — CocoIndex

[CocoIndex](https://github.com/cocoindex-io/cocoindex) is not an MCP server: it is
a Python incremental-indexing library — source, transform, target (file, pgvector,
graph), reprocessing only the delta. It belongs to a project that needs semantic
search of its own, not to the agent's configuration. It ships its own agent skill
in `skills/cocoindex/` of their repo.

```bash
uv tool install cocoindex        # CLI: init, ls, show, update, drop
echo "COCOINDEX_DB=./cocoindex.db" > .env
cocoindex update main.py
```

**It does not need Postgres.** The 1.0 line uses a local per-app database file
(`COCOINDEX_DB`); pgvector is a *target* you choose, not a prerequisite.

An app is `coco.App(name, main_fn, **args)`; the function marked
`@coco.fn(memo=True)` is the unit the engine memoises; `localfs.walk_dir(...)`
with `coco.mount_each(...)` is the pair that walks the source. Inside the
function, `file.file_path` is a `FilePath`, not a `pathlib.Path`: calling
`.read_text()` directly raises `AttributeError`, so `.resolve()` first.

**Memoisation is by content, not by mtime.** Measured over this fleet's 84
`SKILL.md` files: first run `84 added`; next run with no change `84 unchanged`; a
`touch` on one file is still `84 unchanged`; a real one-line edit gives
`1 reprocessed, 83 unchanged`.

---

## 7. `settings.json` — what is not in CLAUDE.md

- `permissions.deny`: `rm -rf` and variants, `sudo`, `mkfs`/`dd`/`shred`, `curl | sh`, reading `.env`/`secrets/**`/`*.pem`/`*.key`/`id_rsa`
- `permissions.ask`: `rm`/`Remove-Item`, `sed`/`awk`, `git reset`/`push --force`/`clean`, package publish, `docker rm`/`system prune`
- `skillListingBudgetFraction: 0.06` — the fraction of the window reserved for listing skills. The default is `0.01`, which gives 8,000 chars: the fleet alone passes 30,000, and above the ceiling Claude Code **truncates the descriptions**, leaving only the name. A skill with no visible description is never chosen on its own
- `statusLine`: `ccstatusline`, 10s refresh
- `autoUpdatesChannel: "latest"`

---

## 8. Scripts

| Script | What it does |
|---|---|
| `bootstrap.mjs` | Installs the whole setup on a fresh machine — plugins, uv, serena, cocoindex, the codebase-memory MCP and serena's hooks. Idempotent; `--dry-run` prints the plan |
| `cc-update.sh` | Updates what bootstrap installed: Claude Code, every marketplace and plugin (user and project scope), the local MCPs and ccstatusline. Skips what is not installed; `-n` prints the plan |
| `test_bootstrap.mjs` | Covers the bootstrap's per-platform asset names and the hook merge |
| `test_guard_bash.mjs` | Covers what `guard-dangerous-bash.mjs` blocks and what it must stop blocking |
| `gen-inventory.py` | Regenerates the tables in this file and in the README. `--check` fails when they are stale |
| `check-doc-refs.py` | Fails when the prose names a command or skill that no longer exists |
| `audit-sweep.py` | The mechanical pass of `/skill-audit`: size against the reference, frontmatter, broken link, residue from another tool |
| `check-project-skills.sh` | Finds a project skill shadowed by a personal skill of the same name |
| `audit-labels.sh` | Checks the issue labels |

Handoffs are not versioned here. This repository is the fleet, not a project, so a
handoff about it has no reader other than the next session: it goes to
`~/.claude/handoffs/`, named `YYYY-MM-DD-slug.md`. Only a project repository keeps
handoffs in `docs/handoffs/`, where they are repository artifacts and get committed.
Do not create that folder here — the `handoff` skill writes into it whenever it
exists.

All of these run in CI (`.github/workflows/checks.yml`), on pushes to `main` and
on every PR: the two doc checks, the sweep, and the three test files. Until
2026-09-17 the workflow ran only the first two, so every sweep rule was enforced
by somebody remembering to run it — the same shape of failure the sweep exists to
catch.

---

## 8a. Releasing: the version is the release

There are **no git tags**. Every entry's `version` in `.claude-plugin/marketplace.json`
is bumped together. The runtime installs a versioned copy.
`claude plugin update` has nothing to install unless that number moved. **Every PR that changes
anything shipped bumps all five versions.**

That has two consequences nobody remembers until it bites:

- **Stacked PRs can conflict on version lines.** Each branch bumps all five versions
  assuming the one before it already merged, so they must merge in order.
  Out of order you can get conflicts or a version that walks backwards.
  Resolution is always: keep all five at the higher number, re-run the checks,
  push, wait for CI, merge.
- **A child PR dies when its parent's branch is deleted.** Merging with
  `--delete-branch` closes any PR still targeting that branch, and GitHub refuses
  to reopen it (`GraphQL: Could not open the pull request`). **Retarget the child
  to `main` before merging the parent**; once it is closed the only way back is a
  new PR from the same branch.

After the merge, run `claude plugin update` for each of the five installed plugins.
Restart when prompted. Old version directories stay in
`~/.claude/plugins/cache/jgbriel/<plugin>/`; deleting the one the running
session loaded its hooks from breaks that session, so clean them up after the
restart, not before.

---

## 9. Setup

One command on any of the three platforms:

```bash
node scripts/bootstrap.mjs      # --dry-run to see the plan first
```

It installs the four plugins, `uv`, serena (with `serena setup claude-code` and
the four hooks from §6), cocoindex and the codebase-memory MCP, skipping whatever
is already present. `codebase-memory-mcp` ships no Windows build, so on Windows
that one step reports itself skipped.

Install all five fleet plugins by hand:

```bash
claude plugin marketplace add jgbriel-io/jgbriel-skills
claude plugin install jgbriel-skills@jgbriel
claude plugin install jgbriel-dev@jgbriel
claude plugin install jgbriel-vault@jgbriel
claude plugin install jgbriel-tcc@jgbriel
claude plugin install jgbriel-meta@jgbriel
```

Keep `jgbriel-skills` enabled. Set the other four plugins to `false` in the user
`settings.json` `enabledPlugins`. Enable each needed plugin in the repository's committed
`.claude/settings.json`, for example `"jgbriel-dev@jgbriel": true` under `enabledPlugins`.
Worktrees inherit that setting.

For development, point the marketplace at the working copy. The runtime is still
a versioned copy. Bump every entry's `version` together in
`.claude-plugin/marketplace.json` before updating all five plugins.
**Without the bump, update has nothing to install and the change never arrives.**

MCP server secrets, through a user env var:

```powershell
[System.Environment]::SetEnvironmentVariable('GITHUB_PERSONAL_ACCESS_TOKEN', 'ghp_xxx', 'User')
```

```bash
export GITHUB_PERSONAL_ACCESS_TOKEN=ghp_xxx   # in ~/.bashrc
```
