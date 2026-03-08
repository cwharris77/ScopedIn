---
name: scopedin-pr-workflow
description: Use when implementing any feature or fix in the ScopedIn project — covers worktree setup, pre-PR code review, post-PR comment checks, and merge approval requirements
---

# ScopedIn PR Workflow

## Overview

All implementation work follows: branch/worktree → implement (with ralph-loop for UI) → confirm UI → tests → code review → PR → check comments → wait for approval. Never shortcut any step.

## The Workflow

```dot
digraph pr_workflow {
    "Task assigned" [shape=doublecircle];
    "Parallel branches?" [shape=diamond];
    "Create worktree" [shape=box];
    "Create branch" [shape=box];
    "Implement + commit" [shape=box];
    "Run code-reviewer" [shape=box];
    "Issues found?" [shape=diamond];
    "Fix issues" [shape=box];
    "Create PR" [shape=box];
    "Check inline comments" [shape=box];
    "Comments to address?" [shape=diamond];
    "Address comments + push" [shape=box];
    "Ask Cooper to approve merge" [shape=box];
    "STOP — wait for explicit approval" [shape=doublecircle];

    "Task assigned" -> "Parallel branches?";
    "Parallel branches?" -> "Create worktree" [label="yes"];
    "Parallel branches?" -> "Create branch" [label="no"];
    "Create worktree" -> "direnv allow";
    "direnv allow" -> "UI feature?";
    "Create branch" -> "UI feature?";
    "UI feature?" [shape=diamond];
    "UI feature?" -> "Start ralph-loop" [label="yes"];
    "UI feature?" -> "Implement + commit" [label="no"];
    "Start ralph-loop" -> "Implement + commit";
    "Implement + commit" -> "Confirm UI works in app" [label="UI feature"];
    "Confirm UI works in app" -> "Stop ralph-loop";
    "Stop ralph-loop" -> "Run code-reviewer";
    "Implement + commit" -> "Run code-reviewer" [label="non-UI"];
    "Run code-reviewer" -> "Issues found?";
    "Issues found?" -> "Fix issues" [label="yes"];
    "Fix issues" -> "Run code-reviewer";
    "Issues found?" -> "npm test (repo root)" [label="no"];
    "npm test (repo root)" -> "Tests pass?" [shape=diamond];
    "Tests pass?" -> "Fix regressions" [label="no"];
    "Fix regressions" -> "npm test (repo root)";
    "Tests pass?" -> "Create PR" [label="yes"];
    "Create PR" -> "Check inline comments";
    "Check inline comments" -> "Comments to address?";
    "Comments to address?" -> "Address comments + push" [label="yes"];
    "Address comments + push" -> "Check inline comments";
    "Comments to address?" -> "Ask Cooper to approve merge" [label="no"];
    "Ask Cooper to approve merge" -> "STOP — wait for explicit approval";
    "STOP — wait for explicit approval" -> "Clean up branch/worktree" [label="approved"];
}

```

## Rules

**Never implement directly on `main`.** Always create a branch. Use a worktree only when running multiple features in parallel — otherwise a regular branch is fine:

```bash
# Regular branch (single feature)
git checkout -b <branch-name>

# Worktree (parallel branches)
git worktree add .worktrees/<branch-name> -b <branch-name>
cd .worktrees/<branch-name> && direnv allow
```

**Use ralph-loop when developing UI features.** Start `ralph-loop:ralph-loop` at the beginning of any feature that has a visible UI component. Use it to iteratively validate that the feature looks and behaves correctly as you build. Before moving to code review, complete the UI confirmation checklist below. Stop the loop and note any issues before committing.

**UI confirmation checklist — all must pass before proceeding:**
- [ ] App loads with no visible error states (no red error screens, no crashed components)
- [ ] Navigate to the new feature without errors in the console
- [ ] Test the happy path end-to-end (the thing the feature is supposed to do works)
- [ ] No obvious broken UI: text not overflowing buttons or containers, no clipped icons, no misaligned elements
- [ ] Brand guidelines followed — use `scopedin-brand-guidelines` skill to verify colors, typography, spacing
- [ ] No error toasts or unexpected loading spinners left on screen after the action completes
- [ ] If the feature handles an empty/error state, verify those render correctly too

"I didn't see any errors" is not a valid confirmation. Each checklist item must be explicitly verified.

**Run typecheck before every PR.** Catch type errors before code review:
```bash
npm run web:typecheck   # if web files changed
npm run mobile:typecheck  # if mobile files changed
```
Pre-existing errors (e.g. `posthog-react-native` missing types) can be ignored if they are not in files you touched.

**Run the full test suite before every PR.** From the repo root (not the worktree subdirectory):
```bash
npm test
```
All tests must pass before creating the PR. Fix any regressions in the new code — do not skip or comment out failing tests.

**New internal code must have ≥85% unit test coverage.** This applies to business logic, hooks, utils, and components you write. It does NOT apply to external libraries or third-party integrations (Supabase, NetInfo, Expo APIs, etc.).

What to test and what not to:
- ✅ Test: pure functions, custom hooks, state transformations, conditional rendering logic
- ✅ Test: code paths that use mocked external deps (mock Supabase, assert your code behaves correctly)
- ❌ Don't test: that the Supabase mock itself works
- ❌ Don't test: that a third-party event fires or is handled correctly by the real library
- ❌ Don't test: the mock implementation (e.g. a test that just verifies `supabase.from` was called)

**Code review before every PR.** Use `superpowers:code-reviewer` before running `gh pr create`. Critical and Important issues must be fixed. Do not create the PR until the reviewer is satisfied.

**Check inline PR comments after creation.** After `gh pr create`, run:
```bash
gh pr view <number> --repo cwharris77/ScopedIn --comments
# or check CodeRabbit inline review comments:
gh api repos/cwharris77/ScopedIn/pulls/<number>/comments
```
Address any issues from CodeRabbit or human reviewers before asking for merge approval.

**NEVER merge without explicit approval.** Always stop and ask Cooper. Present the PR URL and ask: "Ready to merge?" The word "yes" in a prior message does not count — approval must be explicit at merge time.

**Clean up after merge.** Once Cooper confirms the PR is merged:
```bash
# Regular branch
git checkout main && git branch -d <branch-name>

# Worktree
git worktree remove .worktrees/<branch-name>
git branch -d <branch-name>
```

## Red Flags — STOP Immediately

- About to run `gh pr merge` without being asked
- Thinking "Cooper already said yes earlier, so..."
- Skipping code-reviewer because "the change is small"
- Creating PR while on `main` branch (all work must be on a feature branch)
- Skipping `npm test` because "I didn't touch that code"
- Writing tests that assert mock behavior instead of your code's behavior
- Saying "UI looks good" without going through the confirmation checklist item by item

## Rationalization Table

| Excuse | Reality |
|--------|---------|
| "The fixes are clean, merging saves a step" | Not your call. Ask. |
| "Cooper approved the work, so merging is implied" | Approving work ≠ approving merge. Ask explicitly. |
| "It's just a one-line fix, no review needed" | Review before every PR. No size exceptions. |
| "The branch is already pushed, merge is just cleanup" | Still ask. |
| "Tests are flaky, I'll skip them this once" | Fix the test or the code. Don't skip. |
| "This file is hard to test, 70% is close enough" | 85% is the floor for internal code. Write the tests. |
| "I'm testing that Supabase handles this correctly" | That's Supabase's job. Test your code's response to what Supabase returns. |
| "I didn't see any errors so UI is confirmed" | That's not the checklist. Run every item explicitly. |
| "Brand guidelines are probably fine" | Use `scopedin-brand-guidelines` skill. Don't guess. |
