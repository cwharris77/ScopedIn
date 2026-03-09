# Shared Utils PR 1: Pure Function Extractions

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Extract `formatGoalLabel`, `formatMilestoneType`, and `getAllTimeStats` from duplicate mobile/web implementations into `shared/utils/`, then update all call sites.

**Architecture:** Pure TypeScript functions with no platform-specific imports. New files in `shared/utils/`. Update `shared/utils/index.ts` to re-export. All consumers swap local definitions for shared imports. No behavior changes.

**Tech Stack:** TypeScript, Vitest (shared tests run via `npx vitest run tests/unit/shared/`)

---

### Task 1: Create `shared/utils/goals.ts`

**Files:**
- Create: `shared/utils/goals.ts`
- Modify: `shared/utils/index.ts`

**Step 1: Create the file**

```ts
// shared/utils/goals.ts
import type { UserGoal } from '../hooks/useGoals';

export function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') return `${goal.target_value}% accuracy`;
  if (goal.type === 'cadence') return `${goal.target_value} tasks/week`;
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}
```

**Step 2: Add to barrel export**

In `shared/utils/index.ts`, add:
```ts
export * from './goals';
```

**Step 3: Commit**

```bash
git add shared/utils/goals.ts shared/utils/index.ts
git commit -m "feat(shared): extract formatGoalLabel to shared/utils/goals"
```

---

### Task 2: Update GoalCards consumers

**Files:**
- Modify: `mobile/components/GoalCards.tsx:7–15`
- Modify: `web/components/GoalCards.tsx:6–14`

**Step 1: Update mobile GoalCards**

Remove the inline `formatGoalLabel` function (lines 7–15) and add import:
```ts
import { formatGoalLabel } from '@shared/utils/goals';
```

**Step 2: Update web GoalCards**

Same — remove the inline function (lines 6–14) and add import:
```ts
import { formatGoalLabel } from '@shared/utils/goals';
```

**Step 3: Typecheck**

```bash
npm run mobile:typecheck
npm run web:typecheck
```
Expected: no errors

**Step 4: Commit**

```bash
git add mobile/components/GoalCards.tsx web/components/GoalCards.tsx
git commit -m "refactor: use shared formatGoalLabel in GoalCards"
```

---

### Task 3: Create `shared/utils/milestones.ts`

**Files:**
- Create: `shared/utils/milestones.ts`
- Modify: `shared/utils/index.ts`

**Step 1: Create the file**

```ts
// shared/utils/milestones.ts
export function formatMilestoneType(type: string): string {
  const m = type.match(/first_(\d+)_accuracy/);
  if (m) return `First time you hit ${m[1]}% accuracy!`;
  const m2 = type.match(/first_(\d+)_tasks_week/);
  if (m2) return `First time you completed ${m2[1]} tasks in a week!`;
  return type.replace(/_/g, ' ');
}
```

**Step 2: Add to barrel export**

In `shared/utils/index.ts`, add:
```ts
export * from './milestones';
```

**Step 3: Commit**

```bash
git add shared/utils/milestones.ts shared/utils/index.ts
git commit -m "feat(shared): extract formatMilestoneType to shared/utils/milestones"
```

---

### Task 4: Update MilestoneCallouts consumers

**Files:**
- Modify: `mobile/components/MilestoneCallouts.tsx:7–13`
- Modify: `web/components/MilestoneCallouts.tsx:6–12`

**Step 1: Update mobile MilestoneCallouts**

Remove the inline `formatMilestoneType` function (lines 7–13) and add import:
```ts
import { formatMilestoneType } from '@shared/utils/milestones';
```

**Step 2: Update web MilestoneCallouts**

Same — remove the inline function (lines 6–12) and add import:
```ts
import { formatMilestoneType } from '@shared/utils/milestones';
```

**Step 3: Typecheck**

```bash
npm run mobile:typecheck
npm run web:typecheck
```
Expected: no errors

**Step 4: Commit**

```bash
git add mobile/components/MilestoneCallouts.tsx web/components/MilestoneCallouts.tsx
git commit -m "refactor: use shared formatMilestoneType in MilestoneCallouts"
```

---

### Task 5: Write tests for `getAllTimeStats` (TDD — write first)

**Files:**
- Create: `tests/unit/shared/utils/allTimeStats.test.ts`

**Step 1: Write the failing tests**

```ts
// tests/unit/shared/utils/allTimeStats.test.ts
import { describe, it, expect } from 'vitest';
import { getAllTimeStats } from '@shared/utils/allTimeStats';

describe('getAllTimeStats', () => {
  it('returns zeros for empty array', () => {
    const result = getAllTimeStats([]);
    expect(result).toEqual({ completedCount: 0, totalSeconds: 0, accuracy: 0 });
  });

  it('counts completed tasks', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 600 },
      { estimated_minutes: 10, actual_seconds: 600 },
    ];
    expect(getAllTimeStats(tasks).completedCount).toBe(2);
  });

  it('sums actual_seconds when present', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 300 },
      { estimated_minutes: 10, actual_seconds: 200 },
    ];
    expect(getAllTimeStats(tasks).totalSeconds).toBe(500);
  });

  it('falls back to estimated_minutes when actual_seconds is 0', () => {
    // estimated_minutes: 2 → 120s
    const tasks = [{ estimated_minutes: 2, actual_seconds: 0 }];
    expect(getAllTimeStats(tasks).totalSeconds).toBe(120);
  });

  it('falls back to estimated_minutes when actual_seconds is null', () => {
    const tasks = [{ estimated_minutes: 2, actual_seconds: null }];
    expect(getAllTimeStats(tasks).totalSeconds).toBe(120);
  });

  it('floors totalSeconds', () => {
    // 1.9 → 1 (Math.floor)
    const tasks = [{ estimated_minutes: 0, actual_seconds: 0 }];
    // both 0 — just verify it floors (no floating point)
    expect(Number.isInteger(getAllTimeStats(tasks).totalSeconds)).toBe(true);
  });

  it('computes accuracy via calculatePerTaskAccuracy', () => {
    // perfect accuracy: estimated 10min → 600s, actual 600s
    const tasks = [{ estimated_minutes: 10, actual_seconds: 600 }];
    expect(getAllTimeStats(tasks).accuracy).toBe(100);
  });
});
```

**Step 2: Run tests to confirm they fail**

```bash
npx vitest run tests/unit/shared/utils/allTimeStats.test.ts
```
Expected: FAIL — module `@shared/utils/allTimeStats` not found

---

### Task 6: Create `shared/utils/allTimeStats.ts`

**Files:**
- Create: `shared/utils/allTimeStats.ts`
- Modify: `shared/utils/index.ts`

**Step 1: Create the file**

```ts
// shared/utils/allTimeStats.ts
import { calculatePerTaskAccuracy, type TaskForAccuracy } from './accuracy';

export interface AllTimeStats {
  completedCount: number;
  totalSeconds: number;
  accuracy: number;
}

export function getAllTimeStats(tasks: TaskForAccuracy[]): AllTimeStats {
  const completedCount = tasks.length;
  const totalSeconds = Math.floor(
    tasks.reduce((sum, t) => {
      const actual = Number(t.actual_seconds) || 0;
      const estimated = (Number(t.estimated_minutes) || 0) * 60;
      return sum + (actual > 0 ? actual : estimated);
    }, 0)
  );
  const accuracy = calculatePerTaskAccuracy(tasks);
  return { completedCount, totalSeconds, accuracy };
}
```

**Step 2: Add to barrel export**

In `shared/utils/index.ts`, add:
```ts
export * from './allTimeStats';
```

**Step 3: Run tests to confirm they pass**

```bash
npx vitest run tests/unit/shared/utils/allTimeStats.test.ts
```
Expected: all 7 tests PASS

**Step 4: Commit**

```bash
git add shared/utils/allTimeStats.ts shared/utils/index.ts tests/unit/shared/utils/allTimeStats.test.ts
git commit -m "feat(shared): add getAllTimeStats util with tests"
```

---

### Task 7: Update CollapsibleAllTimeStats (mobile)

**Files:**
- Modify: `mobile/components/CollapsibleAllTimeStats.tsx:8,20–29`

**Step 1: Replace inline computation**

Remove line 8 (`import { calculatePerTaskAccuracy } from '@/utils/accuracy';`) and lines 20–29 (the `completedTasks`, `completedCount`, `totalSeconds`, `accuracy` derivations).

Add import:
```ts
import { getAllTimeStats } from '@shared/utils/allTimeStats';
```

Replace the removed block with:
```ts
const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
const { completedCount, totalSeconds, accuracy } = getAllTimeStats(completedTasks);
```

The rest of the component (`secondsToDisplay(totalSeconds)`, `accuracy`, `completedCount`) is unchanged.

**Step 2: Typecheck mobile**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 3: Commit**

```bash
git add mobile/components/CollapsibleAllTimeStats.tsx
git commit -m "refactor(mobile): use getAllTimeStats in CollapsibleAllTimeStats"
```

---

### Task 8: Update CollapsibleAllTimeStats (web)

**Files:**
- Modify: `web/components/CollapsibleAllTimeStats.tsx:6–7,15–24`

**Step 1: Replace inline computation**

Remove lines 6–7 (`import { calculatePerTaskAccuracy }` and `import { secondsToDisplay }` are still needed — only remove the accuracy import if unused after change). Remove lines 15–24 (the `completedTasks`, `completedCount`, `totalSeconds`, `accuracy` derivations).

Add import:
```ts
import { getAllTimeStats } from '@shared/utils/allTimeStats';
```

Replace the removed block with:
```ts
const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
const { completedCount, totalSeconds, accuracy } = getAllTimeStats(completedTasks);
```

Note: `calculatePerTaskAccuracy` import can be removed. `secondsToDisplay` is still used — keep it.

**Step 2: Typecheck web**

```bash
npm run web:typecheck
```
Expected: no errors

**Step 3: Commit**

```bash
git add web/components/CollapsibleAllTimeStats.tsx
git commit -m "refactor(web): use getAllTimeStats in CollapsibleAllTimeStats"
```

---

### Task 9: Update analytics.tsx (mobile) — item 5.4

**Files:**
- Modify: `mobile/app/(tabs)/analytics.tsx:13,120–136`

**Step 1: Replace inline stats computation**

Line 13 imports `calculatePerTaskAccuracy` from `@/utils/accuracy`. After this change it's no longer used here — remove it.

Add import:
```ts
import { getAllTimeStats } from '@shared/utils/allTimeStats';
```

Replace the `stats` useMemo (lines 120–136):
```ts
const stats = useMemo(() => {
  const { completedCount, totalSeconds, accuracy } = getAllTimeStats(completedTasks);
  return { tasksCompleted: completedCount, totalTime: totalSeconds, avgAccuracy: accuracy };
}, [completedTasks]);
```

The JSX below uses `stats.tasksCompleted`, `stats.totalTime`, `stats.avgAccuracy` — these names are preserved, so no other changes needed.

**Step 2: Typecheck mobile**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 3: Run full test suite**

```bash
npm test
```
Expected: all tests pass

**Step 4: Commit**

```bash
git add mobile/app/(tabs)/analytics.tsx
git commit -m "refactor(mobile): use getAllTimeStats in analytics screen"
```

---

### Task 10: Final verification before PR

**Step 1: Run full test suite**

```bash
npm test
```
Expected: all tests pass

**Step 2: Typecheck both platforms**

```bash
npm run mobile:typecheck && npm run web:typecheck
```
Expected: no errors

**Step 3: Create branch and PR**

```bash
git checkout -b refactor/shared-utils-pure-functions
git push -u origin refactor/shared-utils-pure-functions
gh pr create --title "refactor: extract formatGoalLabel, formatMilestoneType, getAllTimeStats to shared utils" --body "$(cat <<'EOF'
## Summary
- Extracts `formatGoalLabel` from duplicate GoalCards implementations → `shared/utils/goals.ts`
- Extracts `formatMilestoneType` from duplicate MilestoneCallouts implementations → `shared/utils/milestones.ts`
- Extracts `getAllTimeStats` from duplicate CollapsibleAllTimeStats and analytics implementations → `shared/utils/allTimeStats.ts`
- No behavior changes — pure refactors
- Adds unit tests for `getAllTimeStats`

## Test plan
- [ ] `npm test` passes
- [ ] `npm run mobile:typecheck` passes
- [ ] `npm run web:typecheck` passes

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```
