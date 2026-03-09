# Shared Utils PR 2: useElapsedSeconds Hook

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Extract the inline elapsed-time interval logic from `web/components/TaskCard.tsx` into a shared `useElapsedSeconds` hook in `shared/hooks/`, eliminating the duplicate of `getElapsedSecondsWithNow` logic.

**Architecture:** `useElapsedSeconds(task)` composes two existing shared primitives: `useNow(isRunning)` (already in `shared/hooks/`) and `getElapsedSecondsWithNow(task, nowMs)` (already in `shared/utils/time.ts`). Web `TaskCard` replaces its `useState` + `useEffect` + inline calculation with a single hook call. Mobile `TaskCard` is not touched.

**Tech Stack:** TypeScript, React, Vitest + `@testing-library/react` (same as `useNow.test.ts`)

---

### Task 1: Write tests for `useElapsedSeconds` (TDD — write first)

**Files:**
- Create: `tests/unit/shared/hooks/useElapsedSeconds.test.ts`

**Step 1: Write the failing tests**

```ts
// tests/unit/shared/hooks/useElapsedSeconds.test.ts
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useElapsedSeconds } from '@shared/hooks/useElapsedSeconds';

const BASE_TIME = 1_700_000_000_000; // arbitrary fixed timestamp

function makeTask(overrides: {
  status?: string;
  actual_seconds?: number | null;
  started_at?: string | null;
}) {
  return {
    status: overrides.status ?? 'pending',
    actual_seconds: overrides.actual_seconds ?? null,
    started_at: overrides.started_at ?? null,
  };
}

describe('useElapsedSeconds', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE_TIME);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns 0 when task is pending and has no actual_seconds', () => {
    const task = makeTask({ status: 'pending' });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(0);
  });

  it('returns actual_seconds when task is completed', () => {
    const task = makeTask({ status: 'completed', actual_seconds: 300 });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(300);
  });

  it('returns actual_seconds when task is paused', () => {
    const task = makeTask({ status: 'pending', actual_seconds: 120 });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(120);
  });

  it('returns live elapsed when task is running', () => {
    const startedAt = new Date(BASE_TIME - 60_000).toISOString(); // started 60s ago
    const task = makeTask({ status: 'running', actual_seconds: 0, started_at: startedAt });
    const { result } = renderHook(() => useElapsedSeconds(task));
    // 0 base + 60s live delta
    expect(result.current).toBe(60);
  });

  it('accumulates actual_seconds with live delta when running', () => {
    const startedAt = new Date(BASE_TIME - 30_000).toISOString(); // started 30s ago
    const task = makeTask({ status: 'running', actual_seconds: 100, started_at: startedAt });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(130);
  });

  it('ticks every second while running', async () => {
    const startedAt = new Date(BASE_TIME).toISOString();
    const task = makeTask({ status: 'running', actual_seconds: 0, started_at: startedAt });
    const { result } = renderHook(() => useElapsedSeconds(task));

    expect(result.current).toBe(0);

    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current).toBe(3);
  });

  it('stops ticking when task becomes non-running', async () => {
    const startedAt = new Date(BASE_TIME).toISOString();
    const runningTask = makeTask({ status: 'running', actual_seconds: 0, started_at: startedAt });
    const { result, rerender } = renderHook(({ task }) => useElapsedSeconds(task), {
      initialProps: { task: runningTask },
    });

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current).toBe(2);

    const pausedTask = makeTask({ status: 'pending', actual_seconds: 2, started_at: null });
    rerender({ task: pausedTask });

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    // Stopped at 2, not advancing
    expect(result.current).toBe(2);
  });
});
```

**Step 2: Run tests to confirm they fail**

```bash
npx vitest run tests/unit/shared/hooks/useElapsedSeconds.test.ts
```
Expected: FAIL — module `@shared/hooks/useElapsedSeconds` not found

---

### Task 2: Create `shared/hooks/useElapsedSeconds.ts`

**Files:**
- Create: `shared/hooks/useElapsedSeconds.ts`

**Step 1: Create the hook**

```ts
// shared/hooks/useElapsedSeconds.ts
import { getElapsedSecondsWithNow, type TaskElapsedInput } from '../utils/time';
import { useNow } from './useNow';

export function useElapsedSeconds(task: TaskElapsedInput): number {
  const isRunning = task.status === 'running' && !!task.started_at;
  const now = useNow(isRunning);
  return getElapsedSecondsWithNow(task, now);
}
```

**Step 2: Run tests to confirm they pass**

```bash
npx vitest run tests/unit/shared/hooks/useElapsedSeconds.test.ts
```
Expected: all 7 tests PASS

**Step 3: Commit**

```bash
git add shared/hooks/useElapsedSeconds.ts tests/unit/shared/hooks/useElapsedSeconds.test.ts
git commit -m "feat(shared): add useElapsedSeconds hook with tests"
```

---

### Task 3: Update web TaskCard to use the hook

**Files:**
- Modify: `web/components/TaskCard.tsx:1–56`

**Step 1: Replace the inline timer logic**

Remove from the imports: `useEffect, useState` (only if unused after — check the full file; both are only used for the timer pattern).

Add import:
```ts
import { useElapsedSeconds } from '@shared/hooks/useElapsedSeconds';
```

Remove these lines entirely:
```ts
const [now, setNow] = useState(() => Date.now());

useEffect(() => {
  if (!isRunning || !task.started_at) return;

  const interval = setInterval(() => {
    setNow(Date.now());
  }, 1000);

  return () => clearInterval(interval);
}, [isRunning, task.started_at]);

const elapsed =
  isRunning && task.started_at
    ? (task.actual_seconds || 0) + Math.floor((now - new Date(task.started_at).getTime()) / 1000)
    : task.actual_seconds || 0;
```

Replace with:
```ts
const elapsed = useElapsedSeconds(task);
```

The `elapsed` variable is used on line 123 (`{elapsed > 0 && <span>Elapsed: {secondsToDisplay(elapsed)}</span>}`) — that line is unchanged.

**Step 2: Typecheck web**

```bash
npm run web:typecheck
```
Expected: no errors

**Step 3: Run full test suite**

```bash
npm test
```
Expected: all tests pass

**Step 4: Commit**

```bash
git add web/components/TaskCard.tsx
git commit -m "refactor(web): use useElapsedSeconds hook in TaskCard"
```

---

### Task 4: Final verification before PR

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
git checkout -b refactor/use-elapsed-seconds-hook
git push -u origin refactor/use-elapsed-seconds-hook
gh pr create --title "refactor(web): replace TaskCard timer with useElapsedSeconds hook" --body "$(cat <<'EOF'
## Summary
- Adds `shared/hooks/useElapsedSeconds.ts` composing existing `useNow` + `getElapsedSecondsWithNow`
- Replaces `useState`/`useEffect`/`setInterval` inline timer in `web/components/TaskCard.tsx` with a single hook call
- Mobile TaskCard unchanged (already uses TasksContext for elapsed time)
- No behavior changes

## Test plan
- [ ] `npm test` passes
- [ ] `npm run web:typecheck` passes
- [ ] Task cards show correct elapsed time ticking in browser

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```
