---
description: Issue label taxonomy for every repository running the PRD-to-issue pipeline. Read before creating, labelling, triaging or auditing issues.
---

# Issue labels

One taxonomy across every repository that runs the PRD-to-issue pipeline. Four axes, all
prefixed — a bare label name is a leftover, not a valid value.

| Axis | Values | Cardinality |
|---|---|---|
| `state:` | `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, `blocked-by-module` | **exactly 1** on every open issue |
| `type:` | `bug`, `enhancement`, `docs` | 0 or 1 |
| `model:` | `opus/sol`, `sonnet/sol`, `haiku/luna` | **exactly 1** on every open issue |
| `domain:` | varies per repo — labels, or milestones where the repo opts in | 0..n labels, or **exactly 1** milestone |
| `sprint:` | declared per repo (e.g. `0`…`4`, `later`), only where the repo opts in | 0 or 1; **exactly 1** where the repo declares it |

The first five `state:` values are the `triage` skill's canonical roles, one-to-one — that skill
needs no translation layer here. Its `needs-triage → needs-info → …` transitions apply as written.
The sixth, `blocked-by-module`, sits outside that mapping — see below.

### What the states mean here

- **`needs-info`** — stopped waiting on a **third party**: the client, a supplier, a provider.
  Anything phrased "depends on <someone>" lands here. A `depends_on` between your own PRDs is
  **not** this — that is ordering, already carried by the frontmatter, and it does not change an
  issue's state.
- **`blocked-by-module`** — waits on another module of **this project's own codebase** landing as
  actual code, not on a third party and not on a human-only step. Added by one pipeline repo's decision
  256 (2026-09-08, `docs/decisions/decisions.md`) because `depends_on` alone is frontmatter,
  invisible to a `state:`-filtered board, and forcing this case into `needs-info` would make an
  internal wait indistinguishable from an external one. Name it after the shape of the block, not
  the blocking issue or decision number, so the label stays correct after that issue closes.
- **`ready-for-human`** — you can do it now, it just cannot be delegated: creating a vendor
  account, issuing a credential, a decision only you can make. There is no `HITL:` title prefix;
  this label replaced it.
- **Birth state depends on origin.** An issue published by `to-prd` or `to-issues` is born
  `ready-for-agent` — by construction it carries closed acceptance criteria, which `to-prd` step 4
  verifies. An issue you open by hand is born `needs-triage`.
- **Closed issues are historical record.** The cardinality rule reaches open issues only; never
  stamp a state onto something already closed.

### The other two axes

- **`model:` is complexity, not urgency.** Execution order already comes from `depends_on` and the
  issue number. An issue can be urgent and mechanical.
- **Each value pairs a Claude tier with its Codex equivalent**, the Heavy, Day-to-day and Mechanical
  rows of §3's table: `opus/sol` is Opus high or Sol high, `sonnet/sol` is Sonnet medium or Sol
  medium, `haiku/luna` is Haiku low or Luna low. The issue suggests a model for whichever agent
  picks it up; the effort tells the two Sol labels apart.
- **It does not belong in PRD frontmatter** — neither does `state:`. The tier is per slice, not per
  PRD: one PRD's RLS migration is `model:opus/sol` while its plain CRUD is `model:sonnet/sol`. Frontmatter
  carries only what is stable: `domain:` labels and `depends_on`.
- **Tier mismatch is a stop, not a switch.** Picking up an issue labelled above the session's
  current model: say so and wait, per §3 — never switch on your own. Working below it (Opus on a
  `model:haiku/luna` issue) needs no ceremony.
- **`domain:` is declared per repository**, in that repo's own `CLAUDE.md` or `AGENTS.md`, and
  only once it is actually needed. A repo with no declared domains runs on the universal axes alone.
- **A repo may carry `domain:` as milestones instead of labels** — a milestone shows a progress bar
  a label cannot. It opts in with the phrase `Domain axis: milestones` in that file, followed by the
  list of milestone titles. There, every open issue belongs to **exactly one** milestone from that
  list and no new issue gets a `domain:` label. Once every issue that carried a `domain:` label sits
  in its milestone, delete the old label definitions: the milestone is the only domain record,
  closed issues included (a pipeline repo, 2026-12-11). Every other repo keeps labels.

- **`sprint:` is delivery order, not domain or urgency.** A repo opts in by declaring its values in
  its `CLAUDE.md`/`AGENTS.md` (a pipeline repo, 2026-12-09: the road to the MVP). It never replaces
  the `domain:` milestone, because GitHub allows one milestone per issue. A sprint ends when its
  exit criterion is met, not on a date.

### Mechanics

- **`to-issues` and `to-prd` provision what is missing.** Before publishing, create any absent
  label with `gh label create` (idempotent — ignore "already exists"): the universal axes above,
  and the `domain:` vocabulary from the repo's `CLAUDE.md`. A new repository needs no manual
  setup; its first issue provisions it. In a milestone repo they create no `domain:` label: a
  missing declared milestone is created with `gh api repos/{owner}/{repo}/milestones -f
  title="<title>"` (ignore "already_exists"), and the issue is published with `--milestone "<title>"`.
- **Never invent a value** outside the table or the repo's declared `domain:` list. Renaming a
  label preserves its links; creating a near-duplicate silently splits them.
- **Audit:** `D:\Projetos\projetos-pessoais\jgabriel-skills\scripts\audit-labels.sh` sweeps every
  pipeline repo and exits non-zero on a violation. Nothing runs it automatically — run it after a
  slicing session.

Applies to every repository running the PRD-to-issue pipeline. The roster itself is deliberately
not listed here: this repo is public and those repos are not. The live list lives in the untracked
`scripts/.pipeline-repos`, which is also what the audit script reads.

