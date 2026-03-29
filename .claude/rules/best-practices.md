# Best Practices

## 1. Look before you build

Before creating anything new — hook, utility, component, schema — check if it exists:
- `shared/hooks/` — tasks, tags, task-tags, projects, goals, calendar color mode, completed-tasks-in-range
- `shared/utils/` — time formatting, sorting, filtering, date ranges, pagination
- `shared/validation/` — Zod schemas for task forms

Extend existing utilities rather than writing parallel ones.

## 2. Components render, logic lives elsewhere

- **JSX + event wiring + conditional rendering** → component files
- **Business logic** (calculations, transforms, sorting, filtering) → `shared/utils/` as pure functions
- **Stateful logic** (Supabase queries, session checks, optimistic updates) → `shared/hooks/`
- **Validation** → `shared/validation/` with Zod

If a function inside a component could be tested independently, move it out.

## 3. Keep components small and focused

~150 lines max per component. If it handles more than one visual concern, break it up.

Model: `TaskCard` composes six sub-components (`TaskCardHeader`, `TaskCardTags`, `TaskCardActions`, etc.), each with 3–5 props doing exactly one thing.

Page orchestrators (`TasksPageContent`) can be larger — they coordinate hooks and route events — but still delegate all rendering to focused presentational children.

## 4. Hooks own the data layer

All Supabase queries live in `shared/hooks/`. Standard pattern:
- `loading`/`error`/data state
- `useCallback` fetch gated on `session?.user.id`
- Optimistic local state updates on success
- Return `{ data, error }` tuples from mutations

Exception: `shared/utils/fetchCompletedTasksInRange.ts` is a parameterized async utility (accepts supabase client) for paginated queries — no state, so it lives in utils, not hooks.

## 5. Follow Supabase patterns

- RLS: use `(SELECT auth.uid()) = user_id` (correlated subquery), not bare `auth.uid() = user_id` — avoids per-row re-evaluation
- Every table has `idx_tablename_user` index for user-scoped queries
- Join tables (e.g., `task_tags`) validate ownership via subquery on parent table
- Migrations: enable RLS → policies for SELECT/INSERT/UPDATE/DELETE → user index
- Large result sets: use `fetchCompletedTasksInRange` for 1000-row paginated queries

## 6. Styling and theming

- Mobile: NativeWind `className`, colors in `mobile/tailwind.config.js`
- Web: Tailwind v4
- No platform-specific styling or component code in `shared/`
- Never mix the two styling systems

## 7. Responsive styling (mandatory)

Every web UI component must be designed mobile-first. Before writing any layout code:
- Define how the component behaves at mobile (`< md`, < 768px) first, then layer in desktop styles
- Use Tailwind breakpoints (`md:`, `lg:`) for layout shifts — never hardcode widths that don't scale
- Sidebars, panels, and multi-column layouts must have a defined mobile fallback (hidden, stacked, or bottom sheet)
- Touch targets must be at least 44px on mobile — use `min-h-11 min-w-11` or equivalent
- Avoid fixed font sizes like `text-[10px]` without mobile-appropriate fallbacks

## 8. Component colocation

`web/components/` is for components used in **two or more pages**. If a component is only used by one page, colocate it next to that page:

- Page-specific components → `web/app/(app)/<page>/components/`
- Example: calendar components used only by the tasks page → `web/app/(app)/tasks/components/`

When a component graduates to being used by multiple pages, move it to `web/components/`.

## 9. No useEffect — use useMountEffect or alternatives

See `.claude/rules/react-hooks-policy.md`. Never call `useEffect` directly. Use: derived state (inline), event handlers, React Query, or `useMountEffect` from `@shared/hooks/useMountEffect` for one-time external sync on mount. ESLint enforces this.

## 10. No nested ternaries

Never nest ternary expressions in JSX or logic. ESLint enforces this (`no-nested-ternaries`).

```ts
// BAD
const label = isLoading ? 'Loading...' : hasError ? 'Error' : 'Done';

// GOOD — helper function
function getLabel(isLoading: boolean, hasError: boolean) {
  if (isLoading) return 'Loading...';
  if (hasError) return 'Error';
  return 'Done';
}

// GOOD — early returns in JSX
if (isLoading) return <Spinner />;
if (hasError) return <ErrorState />;
return <Content />;
```

Extract to a named function, use early returns, or use `if`/`else` blocks instead.

## 11. Common pitfalls

- `shared/` has NO platform-specific code — no React Native imports, no `Platform.OS`
- Mobile lists use `FlatList` (not `.map()`); web uses standard React rendering
- Mobile's `SecureStore` has 2KB limit on Android — `mobile/lib/supabase.ts` handles chunked storage; do not simplify it
