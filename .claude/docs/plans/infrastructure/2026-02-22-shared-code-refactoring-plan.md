# Shared Code Refactoring Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reduce duplicate code by moving utilities, hooks, and business logic to the shared directory. Focus on non-component code (utils, hooks, services, validation) since web and React Native components do not share well.

**Architecture:** Each refactor is a standalone task. Shared code receives platform-agnostic dependencies (e.g., supabase client, userId) via parameters. Web and mobile become thin callers.

**Tech Stack:** TypeScript, shared package (`@scope-it/shared`), Supabase, React/React Native.

---

## Skills to Use During Implementation

**Before implementing each task, invoke the relevant skills.** Use the Skill tool to load each skill and follow its guidance.

| Skill | Path | When to Use |
|-------|------|--------------|
| **vercel-react-best-practices** | `.agents/skills/vercel-react-best-practices/SKILL.md` | Tasks 1, 4 — React hooks, data fetching, memoization, bundle imports |
| **vercel-react-native-skills** | `.agents/skills/vercel-react-native-skills/SKILL.md` | Tasks 1, 3, 4, 5 — Mobile hooks, screens, state, list perf |
| **vercel-composition-patterns** | `.agents/skills/vercel-composition-patterns/SKILL.md` | Task 1 — Hook API design (dependency injection for supabase/userId), state decoupling |
| **scopedin-brand-guidelines** | `.agents/skills/scopedin-brand-guidelines/SKILL.md` | Task 2 — Auth form error display; any UI touched |
| **web-design-guidelines** | `.agents/skills/web-design-guidelines/SKILL.md` | Task 2 — Web login/signup UX, accessibility |
| **test-driven-development** | Superpowers | All tasks — Write failing tests first, then implement |
| **verification-before-completion** | Superpowers | All tasks — Run `fix-all`, tests, builds before claiming done |

**Per-task skill checkpoints:**

- **Task 1:** vercel-react-best-practices (rerender-dependencies, useCallback deps), vercel-composition-patterns (state-decouple-implementation for options param)
- **Task 2:** scopedin-brand-guidelines (error text styling), web-design-guidelines (auth form UX review)
- **Task 3:** vercel-react-native-skills (mobile form screens), test-driven-development
- **Task 4:** vercel-react-best-practices (js-tosorted-immutable, js-cache-property-access), vercel-react-native-skills (list perf if TasksPageContent changes)
- **Task 5:** verification-before-completion (ensure no regressions)

---

## Summary of Duplications Found

| Duplication | Web | Mobile | Shared | Action |
|------------|-----|--------|--------|--------|
| `useCompletedTasksInRange` | ✅ | ✅ | — | Move to shared |
| `friendlyAuthError` (auth errors) | ❌ (raw msg) | ✅ | — | Move to shared, adopt on web |
| `formStringsToEstimatedMinutes` | Inline | Inline | — | Add to shared/validation |
| `sortTasksByOption` | Inline | Inline | — | Add to shared/utils |
| `calculatePerTaskAccuracy` | shared ✅ | shared ✅ | edge fn copy | Document sync; add shared export |
| `mobile/services/geminiService` | — | ✅ (dead) | shared/llm ✅ | Delete dead code |
| Web login/signup error display | raw `error.message` | `friendlyAuthError` | — | Use shared after Task 2 |

---

## Task 1: Move `useCompletedTasksInRange` to Shared

**Skills:** @vercel-react-best-practices (rerender-dependencies, useCallback deps), @vercel-composition-patterns (generic interface, dependency injection for supabase/userId)

**Files:**
- Create: `shared/hooks/useCompletedTasksInRange.ts`
- Modify: `web/hooks/useCompletedTasksInRange.ts` → re-export or thin wrapper
- Modify: `mobile/hooks/useCompletedTasksInRange.ts` → re-export or thin wrapper
- Test: `tests/unit/shared/hooks/useCompletedTasksInRange.test.ts` (create)

**Step 1: Create shared hook**

The hook needs `supabase` and `userId` from the caller (platform-specific). Design:

```ts
// shared/hooks/useCompletedTasksInRange.ts
import type { SupabaseClient } from '@supabase/supabase-js';
import type { DateRangeOption } from '../utils/dateRange';
import { getDateRangeForPeriod } from '../utils/dateRange';
import { fetchCompletedTasksInRange } from '../utils/fetchCompletedTasksInRange';
import { useCallback, useEffect, useState } from 'react';

interface TaskWithCompletedAt {
  id?: string;
  completed_at?: string | null;
  [key: string]: unknown;
}

export function useCompletedTasksInRange<T extends TaskWithCompletedAt>(
  completedTasks: T[],
  range: DateRangeOption,
  options: { supabase: SupabaseClient; userId: string | undefined }
): { tasks: T[]; loading: boolean } {
  const { supabase, userId } = options;
  // ... (rest identical to current implementation, using options.supabase and options.userId)
}
```

Web and mobile each call it with `{ supabase, userId: session?.user?.id }`.

**Step 2: Create unit test**

Mock `fetchCompletedTasksInRange`, `getDateRangeForPeriod`, provide fake supabase. Test:
- week/month: filters in-memory, no fetch
- year: calls fetch, returns loading then tasks
- null userId: skips fetch

**Step 3: Update web to use shared**

Replace `web/hooks/useCompletedTasksInRange.ts`:

```ts
'use client';

import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Task } from '@shared/types';
import { useCompletedTasksInRange as useShared } from '@shared/hooks/useCompletedTasksInRange';
import type { DateRangeOption } from '@shared/utils/dateRange';

export function useCompletedTasksInRange(
  completedTasks: Task[],
  range: DateRangeOption
): { tasks: Task[]; loading: boolean } {
  const { session } = useAuth();
  return useShared(completedTasks, range, {
    supabase,
    userId: session?.user?.id,
  });
}
```

**Step 4: Update mobile to use shared**

Same pattern: import from `@shared/hooks/useCompletedTasksInRange`, pass `supabase` and `session?.user?.id`.

**Step 5: Run tests and verify**

```bash
npm run fix-all
npm test
npm run web:build
npm run mobile:typecheck
```

**Step 6: Commit**

```bash
git add shared/hooks/useCompletedTasksInRange.ts web/hooks/useCompletedTasksInRange.ts mobile/hooks/useCompletedTasksInRange.ts tests/unit/shared/hooks/useCompletedTasksInRange.test.ts
git commit -m "refactor: move useCompletedTasksInRange to shared"
```

---

## Task 2: Move `friendlyAuthError` to Shared

**Skills:** @scopedin-brand-guidelines (use `text-danger` for error text), @web-design-guidelines (auth form accessibility)

**Files:**
- Create: `shared/utils/authErrors.ts`
- Modify: `mobile/utils/authErrors.ts` → re-export from shared
- Modify: `web/app/login/login-form.tsx` — use `friendlyAuthError`
- Modify: `web/app/signup/signup-form.tsx` — use `friendlyAuthError`
- Test: Move `tests/unit/mobile/utils/authErrors.test.ts` → `tests/unit/shared/utils/authErrors.test.ts`

**Step 1: Create shared util**

Create `shared/utils/authErrors.ts` with the same logic as `mobile/utils/authErrors.ts`. No React/Supabase deps — pure function.

**Step 2: Move and update test**

Move test file to `tests/unit/shared/utils/authErrors.test.ts`, update import to `@shared/utils/authErrors`. Run test to verify.

**Step 3: Update mobile to re-export**

```ts
// mobile/utils/authErrors.ts
export { friendlyAuthError } from '@shared/utils/authErrors';
```

**Step 4: Update web login form**

In `login-form.tsx`, replace `setError(error.message)` with `setError(friendlyAuthError(error))`. Add import from `@shared/utils/authErrors`.

**Step 5: Update web signup form**

Same change in `signup-form.tsx` for all `setError(...)` branches that show auth errors.

**Step 6: Export from shared utils index**

Add `export * from './authErrors'` to `shared/utils/index.ts` if not using direct path.

**Step 7: Run verification**

```bash
npm run fix-all
npm test
npm run web:build
```

**Step 8: Commit**

```bash
git commit -m "refactor: move friendlyAuthError to shared, use in web auth forms"
```

---

## Task 3: Add `formStringsToEstimatedMinutes` to Shared

**Skills:** @test-driven-development (write helper tests first), @vercel-react-native-skills (mobile add/edit screens)

**Files:**
- Modify: `shared/validation/taskForm.ts` — add helper
- Modify: `web/components/AddTaskModal.tsx` — use helper
- Modify: `web/components/EditTaskContent.tsx` — use helper
- Modify: `mobile/app/(screens)/add-task.tsx` — use helper
- Modify: `mobile/app/(screens)/edit-task.tsx` — use helper
- Test: `tests/unit/shared/validation/taskForm.test.ts` — add tests for helper

**Step 1: Add helper to validation**

```ts
// shared/validation/taskForm.ts
/** Parse form strings to total estimated minutes. Empty minutesStr uses defaultMins. */
export function formStringsToEstimatedMinutes(
  hoursStr: string,
  minutesStr: string,
  secondsStr = '0',
  defaultMins = 30
): number {
  const h = parseInt(hoursStr, 10) || 0;
  const m = parseInt(minutesStr, 10);
  const mins = isNaN(m) ? defaultMins : m;
  const s = parseInt(secondsStr, 10) || 0;
  return h * 60 + mins + Math.round(s / 60);
}
```

**Step 2: Add unit tests**

Test: empty minutes uses default, valid numbers, edge cases.

**Step 3: Replace in AddTaskModal**

Replace the inline `estimatedMinutes` calculation with `formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 30)`.

**Step 4: Replace in EditTaskContent**

Same for edit form; defaultMins may be 0 for edit.

**Step 5: Replace in mobile add-task**

Replace `parseInt` chain with `formStringsToEstimatedMinutes(...)`.

**Step 6: Replace in mobile edit-task**

Same for edit form.

**Step 7: Verify**

```bash
npm run fix-all
npm test
```

**Step 8: Commit**

```bash
git commit -m "refactor: add formStringsToEstimatedMinutes to shared validation"
```

---

## Task 4: Add `sortTasksByOption` to Shared Utils

**Skills:** @vercel-react-best-practices (js-tosorted-immutable for non-mutating sort, js-cache-property-access in loops), @vercel-react-native-skills (processedTasks useMemo)

**Files:**
- Create or modify: `shared/utils/taskSort.ts`
- Modify: `web/components/TasksPageContent.tsx` — use shared
- Modify: `mobile/app/(tabs)/index.tsx` — use shared
- Test: `tests/unit/shared/utils/taskSort.test.ts` (create)

**Step 1: Create sort utility**

```ts
// shared/utils/taskSort.ts
import type { SortOption } from '@shared/constants/tasks';

interface TaskLike {
  created_at: string;
  estimated_minutes?: number | null;
}

export function sortTasksByOption<T extends TaskLike>(
  tasks: T[],
  sortOption: SortOption
): T[] {
  return tasks.toSorted((a, b) => {
    switch (sortOption) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'oldest':
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'duration':
        return (b.estimated_minutes || 0) - (a.estimated_minutes || 0);
      default:
        return 0;
    }
  });
}
```

**Step 2: Add unit tests**

Test each sort option.

**Step 3: Update web TasksPageContent**

Replace inline `sortTasks` body with `sortTasksByOption(filtered, sortOption)`.

**Step 4: Update mobile HomeScreen**

Replace inline sort in `processedTasks` useMemo with `sortTasksByOption(result, sortBy)`.

**Step 5: Export from shared utils**

Add to `shared/utils/index.ts`.

**Step 6: Verify**

```bash
npm run fix-all
npm test
```

**Step 7: Commit**

```bash
git commit -m "refactor: add sortTasksByOption to shared utils"
```

---

## Task 5: Remove Dead Mobile Gemini Service

**Skills:** @verification-before-completion (run full test suite, mobile typecheck before commit)

**Files:**
- Delete: `mobile/services/geminiService.ts`
- Modify: `tests/unit/mobile/services/geminiService.test.ts` — update or delete

**Step 1: Verify no app usage**

Confirm mobile analytics uses `@shared/services/llm/service` (already verified).

**Step 2: Update or remove test**

The shared LLM service already has tests in `tests/unit/shared/services/llm/service.test.ts`. Options:
- Delete `tests/unit/mobile/services/geminiService.test.ts` (redundant), or
- Update it to test the shared service with a mobile-style mock (pass supabase).

Recommendation: Delete the mobile test file — shared tests cover the behavior. If mobile-specific mocking is valuable, add a test in shared that passes a mocked MinimalSupabaseClient.

**Step 3: Delete mobile geminiService**

```bash
rm mobile/services/geminiService.ts
```

**Step 4: Fix any broken imports**

Search for `@/services/geminiService` — only the test imports it. Remove that test file.

**Step 5: Verify**

```bash
npm test
npm run mobile:typecheck
```

**Step 6: Commit**

```bash
git commit -m "chore: remove dead mobile geminiService, use shared LLM service"
```

---

## Task 6: Document Supabase Edge Function Accuracy Duplication (Optional)

**Skills:** None required — documentation only.

**Files:**
- Modify: `supabase/functions/analyze-tasks/accuracy.ts` — add comment
- Create or update: `docs/architecture.md` or README — note sync requirement

**Step 1: Add sync comment**

The edge function cannot import from the app. Add a prominent comment:

```ts
/**
 * Duplicate of shared/utils/accuracy.ts — Deno edge functions cannot import from workspace.
 * Keep in sync. Formula: (1 - |actual - expected| / expected) * 100, per task, averaged.
 */
```

**Step 2: Consider sync test**

Add a test in `tests/unit/shared/utils/accuracy.test.ts` that exports the formula constants or a golden value. The edge function could be tested against the same golden value in isolation. Defer if low ROI.

---

## Execution Options

**Plan complete and saved to `docs/plans/infrastructure/2026-02-22-shared-code-refactoring-plan.md`.**

Two execution options:

1. **Subagent-Driven (this session)** — Dispatch a fresh subagent per task, review between tasks, fast iteration.

2. **Parallel Session (separate)** — Open a new session with executing-plans, batch execution with checkpoints.

**Which approach?**

---

## Out of Scope (Components)

- FilterBar, TaskCard, etc. — Web and React Native use different primitives; duplication is acceptable.
- CalendarView — Different implementations for web (DOM) vs mobile (native); keep separate.
