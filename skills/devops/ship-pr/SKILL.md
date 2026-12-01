---
name: ship-pr
description: Take one issue and branch through PR creation, review, CI and merge. Use for "ship this", "open the PR", "take this PR to merge", "abre o PR", or "leva até o merge". For several PRs use land-prs; for judging or resolving one PR use pr-acceptance.
---

1. **Preconditions.** Work on one issue, one branch and one PR. Follow the repository's branch naming and base conventions. Confirm authorization for each outward-facing or irreversible action; skill invocation does not override repository rules.

2. **Verify before pushing.** Run typecheck, lint and focused tests for every tier the diff can break. Never bypass hooks. Fix a hook failure and make a new commit; do not amend or skip hooks without authorization.

3. **Push and open.** Push the branch and open the PR using the repository's body template. If none exists, use What, Why (with the issue-closing keyword), How, Result and Follow-ups. Apply labels and milestone per repository rules. Write the body to a file in scratch, never in the repository.

4. **Review once at the end.** Use an independent reviewer on the strongest available model, respecting model and delegation rules. Run `review` before merge; use `pr-acceptance` when judging the PR against its requirements or resolving reviewer requests. Send offline fixes to an offline coding agent if available, following `implement` §2a; the finisher verifies its work. Re-review only after a behavioral fix of a critical finding. Fix every finding in the PR or record it as an issue; drop none.

5. **Poll CI.** Use `land-prs`'s `scripts/poll-checks.sh`, never a blocking watch command that can exit while checks remain pending. Require every check, including static analysis, green on the exact head commit. Read a red check before rerunning it. Rerun a flaky test once and record the result.

6. **Merge.** Follow the repository's rules for who may merge; anything touching CI workflows goes to the human unless delegated. Pin the merge to the head commit. If the base moved, rebase in a worktree, re-verify, and send the force push through the human's command queue in `land-prs` step 4; the agent never force-pushes.

7. **After merge.** Confirm the issue closed, remove the worktree and branch when authorized, and record the outcome for the handoff. Preserve any unmerged or uncommitted work.

## Next

- several PRs open → `land-prs`
- session ending → `handoff`
