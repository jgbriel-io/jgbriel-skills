---
description: Plugins and MCP servers in this environment, when to use serena vs socraticode, the local embedding infra, and known quirks. Read before relying on a plugin or MCP server.
---

# Internal tools (plugins and MCP servers)

- **Plugins on in every session:** `jgbriel-skills` (this fleet), `caveman`, `ponytail`,
  `context-mode`, `socraticode`. A plugin earns its slot by being used; one that has not been
  reached for in a month is costing context for nothing and goes.
- **Plugins and MCP servers that only some projects use stay off at user scope** and are turned on
  where they are used: a plugin through `enabledPlugins` in the project's `.claude/settings.json`
  (shared) or `.claude/settings.local.json` (personal); an MCP server at local scope
  (`claude mcp add -s local`), never in a committed `.mcp.json` when it carries a token. On Windows
  (2026-12-13): `claude-obsidian` in the vault; the `sonarqube` MCP in the repos with a Sonar
  project. `cloudflare` and `hostinger` are the exception: on at user scope since 2026-12-17.
- **context-mode 2.2.x needs Node >= 24.15.** On Windows the `node` on PATH is fnm's default alias,
  which shadows the system install. When only `ctx_doctor` shows up, run it: row D2 names the
  Node version.
- **`cloudflare` and `hostinger` are companion plugins, not part of this fleet's `skills/`.**
  Vendoring a copy here just goes stale between their releases and this repo's —
  see the fleet README's "Third-party skills" table for the pattern.
- **MCP servers installed:** `serena` and `socraticode`, both at user scope.
  They answer different questions and the difference decides which to reach
  for:
  - **`serena`** — symbol level, through a language server, about the file as it
    is **right now**: where a symbol is defined, who references it, and editing
    by symbol rather than by line range. Prefer it over `grep` for "where is X
    defined" and "what calls X" in a language it supports; `grep` stays right for
    a literal string, a config value, or a file it cannot parse.
  - **`socraticode`** — index level, over an **index that was already built**:
    `codebase_search` — hybrid semantic + BM25 search. Prefer it for a question
    about shape across many files, where opening each one would cost the
    session; blast radius goes to serena's `find_referencing_symbols`.
  - **When the two disagree, the LSP is right** — the index can be stale by a
    commit, serena reads the file on disk.
  - **In a code repository both are mandatory, not preferred** (2026-12-07). Over
    the 30 days before, 562 sessions made zero calls to either while Grep took
    every question. Both carry `alwaysLoad: true` (serena in `.claude.json`,
    socraticode in its plugin `mcp.json`, which `scripts/cc-update.sh` restores
    after each update), so no ToolSearch step stands in the way. In a repo:
    - at session start, `codebase_status` for the repo; if it is missing,
      incomplete or older than the last commits, `codebase_update` (or
      `codebase_index` when it was never built) before relying on it;
    - every "where is X defined", "what calls X", "what breaks if X changes"
      goes to serena or socraticode first; `grep` is for literal strings, config
      values, and files neither can parse;
    - edits to a symbol's body or a rename go through serena's symbol tools
      when the language is supported.
    Outside a code repository (the vault, a docs-only folder) neither applies.
  - **Trimmed tool sets** (2026-12-14, #110): only the tools used are loaded.
    serena keeps 9 (`initial_instructions`, `find_symbol`,
    `find_referencing_symbols`, `get_symbols_overview`, `insert_after_symbol`,
    `insert_before_symbol`, `rename_symbol`, `replace_content`,
    `replace_symbol_body`); the other 12 sit in `excluded_tools` of
    `~/.serena/serena_config.yml`, not versioned, global to every client.
    socraticode keeps 6 (`codebase_search`, `codebase_status`, `codebase_index`,
    `codebase_update`, `codebase_health`, `codebase_graph_status`); the other 20
    are in `permissions.deny` of `claude/settings.windows.json` (managed
    settings). Codex needs neither: it defers MCP schemas, so they cost nothing
    at opening. A tool a session needs comes back by deleting its line; for a
    socraticode deny, then re-run `node scripts/bootstrap.mjs` (elevated) so the
    managed copy in `C:\Program Files\ClaudeCode` picks it up. After
    `uv tool upgrade serena-agent` or a socraticode update, re-check both lists.
  - **Infra (2026-09-22 swap, native, zero Docker):** Ollama runs natively
    (CUDA, RTX 2060) with `qwen3-embedding:0.6b` (1024 dims) on port 11434;
    Qdrant runs natively (`qdrant.exe`, no Docker — Windows ships an official
    binary) on port 6333. Configured via `env` in `~/.claude/settings.json`:
    `OLLAMA_MODE=external`, `OLLAMA_URL`, `EMBEDDING_MODEL`,
    `EMBEDDING_DIMENSIONS`, `QDRANT_MODE=external`, `QDRANT_URL`. Ollama
    autostarts on login (its installer's `Ollama.lnk` in the Startup folder);
    Qdrant does not yet — start `qdrant.exe` manually after a reboot until
    that's wired up. On Windows this replaces
    `codebase-memory-mcp` (removed there — MCP entry, its 3 `cbm-*` hooks, and
    both binary copies), which had no Windows build and forced Docker
    containers with no GPU passthrough. The Ubuntu machine still runs
    `codebase-memory-mcp`, installed by `bootstrap.mjs`.
- `context-mode` reduces context consumption — follow its guidance for
  commands with long output (use `ctx_batch_execute`, `ctx_execute_file`).
  **Its MCP server sometimes fails to connect at session start.** When the
  `ctx_*` tools are absent, its hooks still inject guidance pointing at them —
  ignore that guidance and use `Bash`/`Read`/`WebFetch` directly. A restart
  fixes it; the install is fine.
- `caveman` activates compressed response mode. When active, follow its
  rules (lite/full/ultra). Code, commits, PRs, security warnings:
  always in normal prose.
- `Bash` tool still valid for `git`, `mkdir`, `mv`, navigation.
- **CocoIndex is not part of this toolset.** It is a Python incremental-indexing
  library installed on the machine (`cocoindex` CLI), for a *project* that needs
  semantic search of its own. It is never the answer to "how do I search this
  codebase" in a session — that is serena or `codebase_search` above.
- Setting any of this up on a fresh machine is `node scripts/bootstrap.mjs` in
  the fleet repo, not a sequence of commands typed by hand.

