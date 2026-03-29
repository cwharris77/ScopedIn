# CLAUDE.md — shared

Cross-platform code used by both `mobile/` and `web/`. **No platform-specific code here** — no React Native imports, no `Platform.OS`, no browser APIs.

## What Lives Here

| Directory | Purpose |
|-----------|---------|
| `hooks/` | All Supabase queries and stateful logic |
| `utils/` | Pure functions — transforms, sorting, filtering, formatting |
| `validation/` | Zod schemas for task forms |
| `types/` | TypeScript types (`supabase.ts` is auto-generated — don't edit) |
| `constants/` | Shared enums, copy strings, tier limits |
| `services/` | External service integrations (LLM, calendar) |

## Hooks Own the Data Layer

All Supabase queries live in `shared/hooks/`. Standard shape:
- `loading` / `error` / data state
- `useCallback` fetch gated on `session?.user.id`
- Optimistic local updates on success

**Exception**: `fetchCompletedTasksInRange` is a parameterized async util (not a hook) — takes a supabase client, returns data, no state.

## Key Hooks

- `useTasks` — tasks CRUD + timer start/pause/complete
- `useProfile` — user profile + tier
- `useGoals` / `useTags` / `useProjects` / `useSubtasks` / `useTaskTags`
- `useFocusTimer` — shared Pomodoro/focus phase state machine
- `useMountEffect` — **only** escape hatch for useEffect; never call `useEffect` directly

## Key Utils

- `tierGating.ts` → `getTierLimits(tier)` — feature gates; `canFocusMode`, `canDocumentIngestion`, etc.
- `aiPatterns.ts` — mirrors Deno edge function outlier/pattern logic; **keep in sync** with `supabase/functions/analyze-tasks/` manually (Deno can't import npm workspace)
- `recurrence.ts` — next-due-date computation for recurring tasks
- `time.ts` — duration formatting, elapsed seconds
- `taskSort.ts`, `taskFilters.ts`, `taskSearch.ts` — list filtering/sorting

## Adding New Code

Before creating anything new, check if it exists:
- Hook for a Supabase table → `shared/hooks/`
- Pure transform/calculation → `shared/utils/`
- Form validation → `shared/validation/`
- Shared copy string → `shared/constants/`

If a function inside a component could be tested independently, extract it to `shared/utils/`.

## Types

`shared/types/supabase.ts` is auto-generated — regenerate with `npm run generate-types` after schema changes. Never edit manually. Use `import { Database } from '@shared/types'`.
