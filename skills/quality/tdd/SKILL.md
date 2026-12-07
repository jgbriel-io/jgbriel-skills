---
name: tdd
description: The red-green-refactor loop and what makes a test survive a refactor — behavior through the public interface, the seam agreed before writing, a vertical slice instead of writing every test first, and the anti-patterns that pass without verifying anything. Use when the user wants to build or fix something test-first, or says "red-green-refactor", "TDD", "escreve o teste antes". Which layer to test is e2e-testing and integration-testing; this one is the discipline of the cycle, at any layer.
---

# Test-Driven Development

TDD is the red → green → refactor loop. This skill is the reference that makes that loop produce tests worth keeping: what a good test is, where tests go, the anti-patterns, and the workflow. Every section applies on every cycle — consult them before and during the loop, not after.

When exploring the codebase, use the project's domain glossary (`docs/product/CONTEXT.md`, or a root `CONTEXT.md` in older repos) so test names and interface vocabulary match the project's language, and respect the decisions in `docs/decisions/` for the area you're touching.

## What a good test is

Tests verify behavior through public interfaces, not implementation details. Code can change entirely; tests shouldn't. A good test reads like a specification — "user can checkout with valid cart" tells you exactly what capability exists — and survives refactors because it doesn't care about internal structure.

**Write the test from the spec, not from the implementation.** The expected values come from the issue, the spec or a worked example, before you read the code you are about to change. A test written by reading the code copies the code's answer, bugs included, and can never disagree with it.

See [tests.md](references/tests.md) for examples and [mocking.md](references/mocking.md) for mocking guidelines.

## Seams — where tests go

A **seam** is the public boundary you test at: the interface where you observe behavior without reaching inside. Tests live at seams, never against internals.

**Test only at pre-agreed seams.** Before writing any test, write down the seams under test and confirm them with the user. No test is written at an unconfirmed seam. You can't test everything — agreeing the seams up front is how testing effort lands on the critical paths and complex logic instead of every edge case.

Ask: "What's the public interface, and which seams should we test?"

## Anti-patterns

- **Implementation-coupled** — mocks internal collaborators, tests private methods, or verifies through a side channel (querying the database instead of using the interface). The tell: the test breaks when you refactor but behavior hasn't changed.
- **Tautological** — the assertion recomputes the expected value the way the code does (`expect(add(a, b)).toBe(a + b)`, a snapshot derived by hand the same way, a constant asserted equal to itself), so it passes by construction and can never disagree with the code. Expected values must come from an independent source of truth — a known-good literal, a worked example, the spec.
- **Assertion-free** — the test runs code and asserts nothing about its behavior. It raises coverage and verifies nothing; that coverage does not count.
- **Green by subtraction** — deleting, skipping or loosening a failing test to get green. A failing test is a finding; a skip carries its reason in the PR.
- **Horizontal slicing** — writing all tests first, then all implementation. Bulk tests verify _imagined_ behavior: you test the _shape_ of things rather than user-facing behavior, the tests go insensitive to real changes, and you commit to test structure before understanding the implementation. Work in **vertical slices** instead — one test → one implementation → repeat, each test a **tracer bullet** that responds to what the last cycle taught you.

```
WRONG (horizontal):
  RED:   test1, test2, test3, test4, test5
  GREEN: impl1, impl2, impl3, impl4, impl5

RIGHT (vertical):
  RED→GREEN: test1→impl1
  RED→GREEN: test2→impl2
  RED→GREEN: test3→impl3
  ...
```

## Workflow

### 1. Planning

Before writing any code:

- [ ] Confirm with user what interface changes are needed
- [ ] Confirm with user which seams/behaviors to test (prioritize)
- [ ] Identify opportunities for [deep modules](references/deep-modules.md) (small interface, deep implementation)
- [ ] Design interfaces for [testability](references/interface-design.md)
- [ ] List the behaviors to test (not implementation steps), with expected values taken from the spec
- [ ] Get user approval on the plan

### 2. Tracer bullet

Write ONE test that confirms ONE thing about the system:

```
RED:   Write test for first behavior → test fails
GREEN: Write minimal code to pass → test passes
```

This proves the path works end-to-end.

### 3. Incremental loop

For each remaining behavior, one slice at a time:

```
RED:   Write next test → fails
GREEN: Minimal code to pass → passes
```

- One seam, one test, one minimal implementation per cycle.
- Only enough code to pass the current test — don't anticipate future tests or add speculative features.

### 4. Refactor

After all tests in the current slice pass, look for [refactor candidates](references/refactoring.md): extract duplication, deepen modules, apply SOLID where natural. Run tests after each refactor step.

**Never refactor while RED.** Get to GREEN first. This step is scoped to the code you just touched — a full-codebase refactor pass belongs to the `code-review` skill, not this loop.

## Checklist per cycle

```
[ ] Test describes behavior, not implementation
[ ] Expected values came from the spec, not the code
[ ] Test was seen failing before the code made it pass
[ ] Test uses public interface only
[ ] Test would survive internal refactor
[ ] Code is minimal for this test
[ ] No speculative features added
```

## Next

- test-driven slice complete and more implementation remains → `implement`
