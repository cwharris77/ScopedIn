---
name: scopedin-pr-workflow
description: Use when implementing any feature or fix in the ScopedIn project — covers worktree setup, pre-PR code review, post-PR comment checks, merge approval requirements, and code best practices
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
    "Comments to address?" -> "Address comments (commit locally)" [label="yes"];
    "Address comments (commit locally)" -> "More comments?" [shape=diamond];
    "More comments?" -> "Address comments (commit locally)" [label="yes"];
    "More comments?" -> "Push once (all fixes batched)" [label="no"];
    "Push once (all fixes batched)" -> "Check inline comments";
    "Comments to address?" -> "Wait for status checks" [label="no"];
    "Wait for status checks" [shape=box];
    "All checks green?" [shape=diamond];
    "Wait for status checks" -> "All checks green?";
    "All checks green?" -> "Wait for status checks" [label="pending"];
    "All checks green?" -> "Fix CI failures" [label="no"];
    "Fix CI failures" [shape=box];
    "Fix CI failures" -> "Wait for status checks";
    "All checks green?" -> "Ask Cooper to approve merge" [label="yes"];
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

Use the `test-writer` agent to generate tests that match project conventions. Pass it the source file and 1-2 existing test files from the same directory as context.

What to test and what not to:
- ✅ Test: pure functions, custom hooks, state transformations, conditional rendering logic
- ✅ Test: code paths that use mocked external deps (mock Supabase, assert your code behaves correctly)
- ❌ Don't test: that the Supabase mock itself works
- ❌ Don't test: that a third-party event fires or is handled correctly by the real library
- ❌ Don't test: the mock implementation (e.g. a test that just verifies `supabase.from` was called)

**Run `rls-reviewer` agent on any migration before creating the PR.** If the PR touches `supabase/migrations/`, pass the SQL to the `rls-reviewer` agent. Fix any confirmed issues before proceeding.

**Code review before every PR.** Use `superpowers:code-reviewer` before running `gh pr create`. Critical and Important issues must be fixed. Do not create the PR until the reviewer is satisfied.

**Do not push to remote while addressing PR comments.** Every push to an open PR branch triggers a Vercel redeploy. After the PR is created, commit fixes locally as you go — push only once when all comments are resolved. Never push after each individual fix.

**Check inline PR comments after creation.** Use the GitHub MCP tools (not `gh` CLI) to monitor the PR after creation:
```
mcp__github__get_pull_request_comments  — inline review comments (CodeRabbit, reviewers)
mcp__github__get_pull_request_reviews   — review approvals/rejections
mcp__github__get_pull_request_status    — CI check statuses (Vercel, CodeRabbit, etc.)
```
Use these instead of `gh` CLI — they give richer structured data and are easier to re-check.

Address any actionable CodeRabbit or human reviewer comments before asking for merge approval. If a CodeRabbit comment is a nitpick or clearly not worth fixing (e.g. style preference on a one-liner), note why it's being skipped.

**All status checks must be green before asking to merge.** Use `mcp__github__get_pull_request_status` to confirm. If any check is pending, wait and re-check. If a check fails, fix it before proceeding.

**NEVER merge without explicit approval.** Always stop and ask Cooper. Present the PR URL and ask: "Ready to merge?" The word "yes" in a prior message does not count — approval must be explicit at merge time.

**Clean up after merge.** Once Cooper confirms the PR is merged:
```bash
# Regular branch
git checkout main && git branch -d <branch-name>

# Worktree
git worktree remove .worktrees/<branch-name>
git branch -d <branch-name>
```

## Best Practices

**Look before you build.** Before creating anything new — hook, utility, component, schema — check if it exists:
- `shared/hooks/` — tasks, tags, task-tags, projects, goals, calendar color mode, completed-tasks-in-range
- `shared/utils/` — time formatting, sorting, filtering, date ranges, pagination
- `shared/validation/` — Zod schemas for task forms

Extend existing utilities rather than writing parallel ones.

**Components render, logic lives elsewhere.**
- **JSX + event wiring + conditional rendering** → component files
- **Business logic** (calculations, transforms, sorting, filtering) → `shared/utils/` as pure functions
- **Stateful logic** (Supabase queries, session checks, optimistic updates) → `shared/hooks/`
- **Validation** → `shared/validation/` with Zod

If a function inside a component could be tested independently, move it out.

**Keep components small and focused.** ~150 lines max per component. If it handles more than one visual concern, break it up. Model: `TaskCard` composes six sub-components (`TaskCardHeader`, `TaskCardTags`, `TaskCardActions`, etc.), each with 3–5 props doing exactly one thing. Page orchestrators (`TasksPageContent`) can be larger — they coordinate hooks and route events — but still delegate all rendering to focused presentational children.

**Hooks own the data layer.** All Supabase queries live in `shared/hooks/`. Standard pattern: `loading`/`error`/data state, `useCallback` fetch gated on `session?.user.id`, optimistic local state updates on success, return `{ data, error }` tuples from mutations. Exception: `shared/utils/fetchCompletedTasksInRange.ts` is a parameterized async utility (accepts supabase client) for paginated queries — no state, so it lives in utils, not hooks.

**Follow Supabase patterns.** RLS: use `(SELECT auth.uid()) = user_id` (correlated subquery), not bare `auth.uid() = user_id`. Every table has `idx_tablename_user` index for user-scoped queries. Join tables (e.g., `task_tags`) validate ownership via subquery on parent table. Migrations: enable RLS → policies for SELECT/INSERT/UPDATE/DELETE → user index. Large result sets: use `fetchCompletedTasksInRange` for 1000-row paginated queries.

**Styling and theming.** Mobile: NativeWind `className`, colors in `mobile/tailwind.config.js`. Web: Tailwind v4. No platform-specific styling or component code in `shared/`. Never mix the two styling systems.

**Responsive styling (mandatory).** Every web UI component must be designed mobile-first. Before writing any layout code: define how the component behaves at mobile (`< md`, < 768px) first, then layer in desktop styles. Use Tailwind breakpoints (`md:`, `lg:`) for layout shifts — never hardcode widths that don't scale. Sidebars, panels, and multi-column layouts must have a defined mobile fallback (hidden, stacked, or bottom sheet). Touch targets must be at least 44px on mobile — use `min-h-11 min-w-11` or equivalent. Avoid fixed font sizes like `text-[10px]` without mobile-appropriate fallbacks.

**Component colocation.** `web/components/` is for components used in **two or more pages**. If a component is only used by one page, colocate it next to that page: `web/app/(app)/<page>/components/`. Example: calendar components used only by the tasks page → `web/app/(app)/tasks/components/`. When a component graduates to being used by multiple pages, move it to `web/components/`.

**Common pitfalls.** `shared/` has NO platform-specific code — no React Native imports, no `Platform.OS`. Mobile lists use `FlatList` (not `.map()`); web uses standard React rendering. Mobile's `SecureStore` has 2KB limit on Android — `mobile/lib/supabase.ts` handles chunked storage; do not simplify it.

## Red Flags — STOP Immediately

- About to run `gh pr merge` without being asked
- Pushing a commit to fix a single PR comment (batch all fixes, push once)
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
| "I'll push this one fix now and batch the rest later" | Every push re-triggers Vercel. Commit locally, push once when all fixes are done. |
| "Tests are flaky, I'll skip them this once" | Fix the test or the code. Don't skip. |
| "This file is hard to test, 70% is close enough" | 85% is the floor for internal code. Write the tests. |
| "I'm testing that Supabase handles this correctly" | That's Supabase's job. Test your code's response to what Supabase returns. |
| "I didn't see any errors so UI is confirmed" | That's not the checklist. Run every item explicitly. |
| "Brand guidelines are probably fine" | Use `scopedin-brand-guidelines` skill. Don't guess. |
