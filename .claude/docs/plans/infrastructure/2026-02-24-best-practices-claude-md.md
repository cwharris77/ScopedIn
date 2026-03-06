# Best Practices Section Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a `## Best Practices` section to `CLAUDE.md` with principles-first guidance for Claude Code instances.

**Architecture:** Single edit to `CLAUDE.md` — insert a new section after `## Theme Colors` and before `## Environment`. Content is derived from the approved design doc at `.claude/docs/plans/ux/2026-02-24-best-practices-design.md`.

**Tech Stack:** Markdown only — no code changes.

---

### Task 1: Add the Best Practices section to CLAUDE.md

**Files:**
- Modify: `CLAUDE.md` (after `## Theme Colors` block, before `## Environment`)

**Step 1: Read the current file to find the exact insertion point**

Read `CLAUDE.md` and locate the line that reads `## Environment`. The new section goes immediately before it.

**Step 2: Insert the section**

Add the following content immediately before the `## Environment` heading:

```markdown
## Best Practices

### 1. Look before you build

Before creating anything new — a hook, utility, component, or schema — check whether it already exists. `shared/hooks/` has data-fetching hooks for tasks, tags, projects, and goals. `shared/utils/` has time formatting, sorting, filtering, date ranges, and pagination. `shared/validation/` has Zod schemas for task forms. The right move is often to extend an existing utility rather than write a parallel one.

### 2. Components render, logic lives elsewhere

A component file should contain JSX, event handler wiring, and conditional rendering — nothing else. Business logic (calculations, data transformation, sorting, filtering) belongs in `shared/utils/` as pure functions. Stateful logic (Supabase queries, session checks, optimistic updates) belongs in `shared/hooks/`. Validation belongs in `shared/validation/` with Zod. If you find yourself writing a function inside a component that could be tested independently, move it out.

### 3. Keep components small and focused

If a component exceeds ~150 lines or handles more than one visual concern, break it up. The TaskCard is the model: the parent (`mobile/components/TaskCard/index.tsx`) composes six sub-components (`TaskCardHeader`, `TaskCardTags`, `TaskCardActions`, etc.), each receiving 3–5 props and handling exactly one thing. Page-level orchestrators (like `TasksPageContent`) are allowed to be larger — they coordinate hooks and route events to children — but should still delegate all rendering to focused presentational children.

### 4. Hooks own the data layer

All Supabase queries live in `shared/hooks/`. The standard pattern: `loading`/`error`/data state, a `useCallback` fetch gated on `session?.user.id`, optimistic updates on mutations with a `refetch` fallback on error, and returning `{ data, error }` tuples from all mutations. Don't query Supabase directly inside components or utils.

### 5. Follow Supabase patterns

RLS uses direct ownership: `(SELECT auth.uid()) = user_id`. Every table has a `idx_tablename_user` index for user-scoped queries. Join tables (like `task_tags`) validate ownership via a subquery on the parent table. When writing migrations, follow the existing pattern: enable RLS, add policies for all four operations (SELECT/INSERT/UPDATE/DELETE), add the user index. For large result sets (year-view analytics), use `fetchCompletedTasksInRange` which handles pagination at 1000-row pages — don't assume a single query will return everything.

### 6. Styling and theming

Use theme colors from the constants in this file — never hardcode hex values inline. Mobile uses NativeWind `className` with colors defined in `mobile/tailwind.config.js`. Web uses Tailwind v4. Don't mix the two styling systems; no platform-specific styling or component code belongs in `shared/`.

### 7. Common pitfalls

- `shared/` contains no platform-specific code — no React Native imports, no `Platform.OS` checks. Mobile and web each implement their own contexts and platform-specific wrappers.
- Mobile list rendering uses `FlatList` (not `.map()`); web uses standard React rendering. They look similar but have different APIs — don't assume a component from one platform maps directly to the other.
- Mobile's `SecureStore` has a 2KB limit on Android. The Supabase client in `mobile/lib/supabase.ts` handles this with chunked storage — don't replace or simplify it.

```

**Step 3: Verify the edit looks correct**

Read `CLAUDE.md` and confirm:
- The new section appears between `## Theme Colors` and `## Environment`
- All 7 subsections are present
- No duplicate headings

**Step 4: Commit**

```bash
git add CLAUDE.md .claude/docs/plans/ux/2026-02-24-best-practices-design.md .claude/docs/plans/infrastructure/2026-02-24-best-practices-claude-md.md
git commit -m "docs: add best practices section to CLAUDE.md"
```
