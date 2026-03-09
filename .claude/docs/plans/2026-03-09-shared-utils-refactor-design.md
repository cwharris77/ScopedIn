# Design: Shared Utils Refactor

**Date:** 2026-03-09
**Source:** `.claude/docs/refactoring-report.md` — High priority items 1.1, 1.2, 1.4, 5.1, 5.4

## Scope

Two focused PRs extracting duplicated logic into shared packages. No component structure changes, no behavior changes.

---

## PR 1 — Pure function extractions

### New files

**`shared/utils/goals.ts`**
```ts
export function formatGoalLabel(goal: UserGoal): string
```
Extracted from `mobile/components/GoalCards.tsx:7–15` and `web/components/GoalCards.tsx:6–14`.

**`shared/utils/milestones.ts`**
```ts
export function formatMilestoneType(type: string): string
```
Extracted from `mobile/components/MilestoneCallouts.tsx:7–13` and `web/components/MilestoneCallouts.tsx:6–12`.

**`shared/utils/allTimeStats.ts`**
```ts
export interface AllTimeStats {
  completedCount: number;
  totalSeconds: number;
  accuracy: number;
}
export function getAllTimeStats(tasks: TaskForAccuracy[]): AllTimeStats
```
Extracted from `mobile/components/CollapsibleAllTimeStats.tsx:20–29` and `web/components/CollapsibleAllTimeStats.tsx:15–25`.

### Updated files

- `mobile/components/GoalCards.tsx` — remove inline `formatGoalLabel`, import from shared
- `web/components/GoalCards.tsx` — same
- `mobile/components/MilestoneCallouts.tsx` — remove inline `formatMilestoneType`, import from shared
- `web/components/MilestoneCallouts.tsx` — same
- `mobile/components/CollapsibleAllTimeStats.tsx` — remove inline stats computation, use `getAllTimeStats`
- `web/components/CollapsibleAllTimeStats.tsx` — same
- `mobile/app/(tabs)/analytics.tsx` — replace inline `reduce` with `getAllTimeStats` (item 5.4)

### Testing

- `formatGoalLabel` and `formatMilestoneType`: no tests (trivial string formatting, no branching logic worth testing)
- `getAllTimeStats`: unit tests required (≥85% coverage) — covers `completedCount`, `totalSeconds` computation, `accuracy` via `calculatePerTaskAccuracy`

---

## PR 2 — Elapsed time hook

### New file

**`shared/hooks/useElapsedSeconds.ts`**

Wraps `getElapsedSeconds` from `shared/utils/time` with a `setInterval` that fires every second while the task is running. Returns current elapsed seconds as a `number`. No-ops when task is not running.

```ts
export function useElapsedSeconds(task: Task): number
```

### Updated files

- `web/components/TaskCard.tsx` — remove inline `useEffect`/`setInterval`/elapsed state, call `useElapsedSeconds(task)`

### Not changed

- `mobile/components/TaskCard/` — mobile already handles elapsed via `TasksContext`; no change needed

### Testing

- `useElapsedSeconds`: unit tests using fake timers — verify it updates on interval when running, stays stable when not running

---

## Constraints

- No behavior changes — pure refactors
- `shared/` must not import React Native or DOM-specific APIs
- PR size target: ~500 lines max each
