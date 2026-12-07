---
name: implement
description: Implement planned work — a plan, PRD, issue or agreed task. Resolves the target first, refuses to edit without one, works in vertical slices, verifies by the surface actually touched, and closes the record. Use when the user asks to build, implement or code something that has already been decided.
argument-hint: <plan, PRD, issue or task> [scope notes]
disable-model-invocation: true
---

Implement: `<arguments>`

The arguments are whatever the user typed after the skill name; this text calls them `<arguments>`.

## 0. Gate — resolve the target before touching anything

**No resolved target, no edits.** Name what you are implementing and where it is written down: a plan file, a PRD, an issue, or an explicit instruction in this conversation. If you cannot point at one:

- **Scope is large or the approach is undecided** → stop and produce a plan first (`plan`). This is the dominant case, not the exception. Planning is cheap; discovering at step 6 that step 1 was wrong is not.
- **Scope is genuinely trivial** — one sentence, ≤2 files, no technical decision — → say so in one line and go straight ahead. Don't manufacture ceremony for a rename.
- **The request is a question, not an instruction** ("how would we do X?", "can this work?") → answer it. Do not start editing.
- **The plan lives in a session you cannot see** → ask for its contents. Never implement against a plan you are reconstructing from memory of what it probably said.

That last one matters most: this skill fires on its own, so the gate is what separates being invoked from being authorised.

## 1. Pre-existence check — is it already built?

Before writing anything, find out whether the work exists. Search for the central symbols and their consumers.

- **Already done** (merged, issue closed, every step proven) → **do not reimplement.** Report: what exists and the proof; who would be affected if it changed; what would break; then ask what's actually wanted — extend it (new plan, declared dependency), or is this a regression (that's `diagnose`, not this).
- **Partly done** → implement **only the open parts**. Confirm what the code already does before adding to it; half-finished work plus a fresh implementation is worse than either.
- **Not started** → continue below.

## 2. Pre-flight

- **Read the whole plan or spec first**, not just the step you're starting. The project's own conventions and any recorded decisions rule — a settled decision is not re-opened here, it's implemented.
- **Follow the declared order.** A step blocked on an unmet dependency → stop and say so rather than improvising around it. If the plan explicitly authorises a stub to unblock it, build the stub first as its own step.
- **Build the re-test list now**: for every symbol you will *change* (not merely call), find its callers. That list is the verification scope in §4, and it is much cheaper to collect now than to reconstruct later.
- **A shared contract is additive-first.** A schema, type or signature consumed by more than one caller changes by adding an optional field, not by breaking a live consumer. If a breaking change is genuinely required, that's a decision to surface, not to make silently.
- `git log` the area you're about to touch. Recent work there tells you what not to collide with.

## 2a. Split — offline pieces go to Codex

When the work has more than one independent piece, propose the split **before** building: list each piece, whether it needs the network or a database, and who takes it. Every piece that needs neither goes to Codex (`codex exec`) first, unasked: code and its tests, doc rewrites with the facts inlined, checking a diff against criteria, lint and typecheck sweeps. Claude keeps what needs the network or the database (`gh`, installs, DB and browser suites, the push), the commits and the review. If `codex` is not installed, say so once and carry on.

- **One lane, one worktree, one scratch folder.** Shared folders cross-wire reports and bodies between lanes. Respect the machine's lane cap if the project records one.
- **The prompt carries everything.** Codex has no network: inline the issue body and acceptance criteria, name the rule files to read first, and give each lane distinct numbers for anything that collides (decisions, migrations).
- **Narrow passes.** A broad brief makes Codex stop after the first chunk, or only audit. One pass at a time ("API and decisions", then "UI and browser spec"), each ending on "keep going until <check> returns nothing".
- **Chained passes.** Codex stops after roughly 50–75k tokens whatever the brief. Each pass reads the previous report, implements one narrow slice and writes a new report. An inventory-only pass fails: demand “code from the first minute” and cap reading to the path rule and closest existing module.
- **Hand-made worktree setup.** Before the finisher runs database or browser suites or commits, provide what the project's worktree tool normally sets up: ignored environment files, a port slot if allocated, and installed Git hooks.
- **Rulings.** Answer a lane's open question in the next pass's brief using repository precedent first. Escalate only a genuine product or security decision to the human.
- **Report file first**, filled as it goes, in the lane's scratch folder. A lane that dies leaves a record.
- **Invocation.** Write the prompt to `<scratch>/prompt.md`, then launch the lane detached (it outlives any foreground timeout) and wait for it to exit:

  ```bash
  codex exec -s workspace-write --add-dir "<scratch>" -C "<worktree>" --json -o "<scratch>/last.md" \
    - < "<scratch>/prompt.md" > "<scratch>/events.jsonl" 2> "<scratch>/stderr.txt"
  ```

  `-` reads the prompt from the file on stdin: no command-line length limit, and no hang on an open stdin. Quote every path and write it with forward slashes; Git Bash eats unquoted backslashes. Research and review lanes use `-s read-only`. A directory that is not a git repo also needs `--skip-git-repo-check`. Never `--dangerously-bypass-approvals-and-sandbox`.
- **Reading the result.** `last.md` holds the final message; `events.jsonl` holds one JSON event per line, `turn.completed` carrying token usage. A lane failed when the exit code is non-zero or a `turn.failed` event appears. A top-level `error` event alone is not a failure: Codex retries after it.
- **Usage limit.** When the `turn.failed` message names a usage limit, depleted credits or a spend cap (`usage_limit_reached`, "You've hit your usage limit", `*_credits_depleted`), stop launching lanes, say so, and hand the remaining offline pieces to Claude subagents. Read only that message, never grep the whole stream: a lane that read docs containing the phrase would trip it. Codex can also switch model silently "due to usage limits" without failing, so a lane whose quality matters reports the model it ran on.
- **Codex cannot commit.** Its sandbox keeps `.git` read-only even when `.git` sits inside the workspace, and `.agents/` too. Commit its work yourself, with hooks; a change under `.agents/` is yours to make.
- **Cost floor.** Each run spends about 34k input tokens on instructions before any work. Few substantial lanes, not many tiny ones.
- **Nothing a lane wrote is verified until Claude has run it**: diff the lane (including files it was told not to touch), run the suites it could not, then commit.

## 3. Implement — thin vertical slices

- **A slice that compiles and runs beats a finished layer.** Cross the layers early on the smallest possible path; integration risk should fail on a small diff, not a large one.
- **Locate precisely, understand broadly.** Find the source and consumers of the behaviour before editing — but pulling more adjacent code into the change than it needs makes the edit worse, not safer.
- **Close each step out loud when its proof passes.** Besides keeping the work resumable, it is the signal that stops you editing code that is already right; without it an agent keeps going and breaks what worked.
- **Type-check and run tests early and often**, not once at the end.
- **Re-inject the rules at the point of use.** A rule read forty turns ago is not in force. Before writing each step's code, restate — in full, not as a link — the specific conventions that step touches, and the constraints the plan attached to it. A rule cited by name only does not count as re-injected. Every few steps, re-read the plan itself.
- **New logic gets its test alongside it**, in the same step. Not "later".
- **A new dependency is a rare, expensive event.** Check licence and transitive tree *before* installing, not after. Pin the version. If the project pins versions centrally, take it from there and never improvise one.

### Failure protocol

The dominant failure mode is acting early and then insisting — not hallucinating.

- **Name the defect literally.** When asking for a fix (of yourself or a subagent), paste the actual error and name the specific failure — "`accountId` is possibly undefined at `service.ts:142`" — never "fix the problem". Naming it is the difference between a coin flip and a fix.
- **Two attempts on the same step, then stop.** If the second fix also fails, **halt and record state**: the step, both attempts with their real output, and your leading hypothesis. Refining against no oracle until it appears to pass produces something plausible and wrong.
- **A premise collapsed → stop and re-plan.** Don't force the original step through a world that changed.
- **Green by subtraction is not a fix.** Most ways to turn a check green without fixing anything are subtractive, and they look like work: deleting the assertion, widening the type, catching and swallowing the exception, loosening the condition the test was guarding. `swallow the error so the suite passes → keep the error and fix why it is raised`. If a change makes a check pass by removing behaviour, it did not fix anything.
- **Never clear the way with Git.** No stash, reset, rebase, force-push or wiping user data to simplify execution. An experiment that needs another Git state gets an isolated checkout or worktree.

## 4. Verify — by the surface you touched

Read [verification.md](references/verification.md) for the proof matrix, the scenario ladder and the reviewer protocol.

Non-negotiable:

- **A green type-check closes no surface by itself.** Touching a route and watching it compile is indirect evidence, not proof. Nor does a green suite, when the suite never covered the behaviour in question — ask what the passing test would still pass under if the fix were wrong.
- **The plan's own verification section is the floor**, not the target — execute every entry and check every acceptance criterion.
- **Re-test the consumer list** from §2.
- **Report with pasted evidence** — command output, a log excerpt, a screenshot. Never an adjective. A failing test is reported as failing, with its output.

## 5. Close the record

1. Mark the executed steps done **as you close each one**, not in a batch at the end — that's what makes the work resumable by someone else.
2. Run the project's pre-merge checklist, whatever it is.
3. A decision made while implementing that outlives this task → write it down where the project keeps decisions, and say you did.
4. **Propose the commit; don't create it unasked.** An explicit "implement this" authorises the work, not the commit — and never a push.
5. Summarise per surface: what was built, what was deliberately left out and where that's recorded, the verification result, and anything the reviewer flagged.

## Next

- verified diff ready for an authorized PR → `ship-pr`
- a defect needs investigation → `diagnose`
