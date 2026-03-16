# Increase Test Coverage (Web + Mobile) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Increase unit test coverage in `web/` and `mobile/` directories from ~7% (mobile) and ~82% (web components) toward higher coverage, prioritizing pure utils, shared logic, and reusable components.

**Architecture:** Phase by complexity: (1) pure utils with no deps, (2) hooks with mockable deps, (3) presentational components, (4) gap-filling in existing tests. Use existing patterns: Vitest for web/shared, Jest for mobile.

**Tech Stack:** Vitest (web), Jest + jest-expo (mobile), @testing-library/react, @testing-library/react-native

---

## Current Coverage Snapshot

| Area | Stmts | Notes |
|------|-------|-------|
| Web components | ~82% | StatsCards 100%, FilterBar ~72%, TaskCard ~90% |
| Web lib | ~76% | middleware only |
| Mobile components | ~17% | TaskCard, Dropdown, PriorityPicker, ErrorView tested |
| Mobile utils | 0% | authErrors, accuracy |
| Mobile contexts | 0% | All 5 contexts |
| Web/mobile hooks | ~6% | useCompletedTasksInRange |

---

## Phase 1: Pure Utils (highest ROI, no mocking)

### Task 1: mobile/utils/authErrors.test.ts

**Files:**
- Create: `tests/unit/mobile/utils/authErrors.test.ts`

**Step 1: Write tests**

```typescript
import { friendlyAuthError } from '@/utils/authErrors';

describe('friendlyAuthError', () => {
  it('returns network message for fetch/network errors', () => {
    expect(friendlyAuthError({ message: 'Network request failed' })).toBe(
      'Unable to connect. Please check your internet connection and try again.'
    );
    expect(friendlyAuthError({ message: 'fetch failed' })).toBe(
      'Unable to connect. Please check your internet connection and try again.'
    );
  });
  it('returns incorrect credentials message', () => {
    expect(friendlyAuthError({ message: 'Invalid login credentials' })).toBe(
      'Incorrect email or password.'
    );
  });
  it('returns email not confirmed message', () => {
    expect(friendlyAuthError({ message: 'Email not confirmed' })).toBe(
      'Please confirm your email before signing in.'
    );
  });
  it('returns user already registered message', () => {
    expect(friendlyAuthError({ message: 'User already registered' })).toBe(
      'An account with this email already exists.'
    );
  });
  it('returns rate limit message', () => {
    expect(friendlyAuthError({ message: 'too many requests' })).toBe(
      'Too many attempts. Please wait a moment and try again.'
    );
  });
  it('returns password validation message', () => {
    expect(friendlyAuthError({ message: 'Password should be at least 6' })).toBe(
      'Password must be at least 6 characters.'
    );
  });
  it('returns generic message for unknown errors', () => {
    expect(friendlyAuthError({ message: 'Weird error' })).toBe(
      'Something went wrong. Please try again.'
    );
  });
  it('handles null/undefined error', () => {
    expect(friendlyAuthError(null)).toBe('Something went wrong. Please try again.');
  });
});
```

**Step 2:** Run `npm run test:mobile` — expected PASS

**Step 3:** Commit: `test: add authErrors utils tests`

---

### Task 2: shared/utils/dateRange.test.ts

**Files:**
- Create: `tests/unit/shared/utils/dateRange.test.ts`

**Step 1: Write tests**

```typescript
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { getDateRangeForPeriod } from '@shared/utils/dateRange';

describe('getDateRangeForPeriod', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('returns week range (7 days)', () => {
    const { start, end } = getDateRangeForPeriod('week');
    expect(end.getTime()).toBe(new Date('2026-02-21T12:00:00Z').getTime());
    expect(start.getTime()).toBe(new Date('2026-02-14T12:00:00Z').getTime());
  });
  it('returns month range (30 days)', () => {
    const { start } = getDateRangeForPeriod('month');
    expect(start.getTime()).toBe(new Date('2026-01-22T12:00:00Z').getTime());
  });
  it('returns year range (365 days)', () => {
    const { start } = getDateRangeForPeriod('year');
    expect(start.getTime()).toBe(new Date('2025-02-21T12:00:00Z').getTime());
  });
});
```

**Step 2:** Run `npm test` — expected PASS

**Step 3:** Commit: `test: add dateRange utils tests`

---

### Task 3: mobile/utils/accuracy.test.ts (if mobile has its own)

**Files:**
- Inspect: `mobile/utils/accuracy.ts` — it re-exports from shared
- Create: `tests/unit/mobile/utils/accuracy.test.ts` that imports from `@/utils/accuracy` and tests `calculatePerTaskAccuracy` (same behavior as shared, ensures mobile export works)

Actually, `mobile/utils/accuracy.ts` just re-exports. Coverage for shared/utils/accuracy is 100%. Skip or add a single smoke test that re-exports work. **Skip this task** to avoid duplication.

---

## Phase 2: Hooks & Shared Logic

### Task 4: shared/utils/useCompletedTasksInRange (via web hook)

**Files:**
- Create: `tests/unit/shared/hooks/useCompletedTasksInRange.test.ts` — **OR** test via web: `tests/unit/web/hooks/useCompletedTasksInRange.test.ts`

The hook lives in `web/hooks/useCompletedTasksInRange.ts` and uses shared utils. Mock `useAuth`, `supabase`, `getDateRangeForPeriod`, `fetchCompletedTasksInRange`.

**Step 1: Write tests**

```typescript
// tests/unit/web/hooks/useCompletedTasksInRange.test.ts
import { renderHook, waitFor } from '@testing-library/react';
import { useCompletedTasksInRange } from '@/hooks/useCompletedTasksInRange';
import * as AuthContext from '@/contexts/AuthContext';
import * as dateRange from '@shared/utils/dateRange';
import type { Task } from '@shared/types';

vi.mock('@/contexts/AuthContext');
vi.mock('@/lib/supabase');
vi.mock('@shared/utils/fetchCompletedTasksInRange');

describe('useCompletedTasksInRange', () => {
  it('filters tasks for week range without fetching', async () => {
    vi.mocked(AuthContext.useAuth).mockReturnValue({ session: { user: { id: 'u1' } } } as any);
    vi.spyOn(dateRange, 'getDateRangeForPeriod').mockReturnValue({
      start: new Date('2026-02-14'),
      end: new Date('2026-02-21'),
    });
    const tasks: Task[] = [
      { id: '1', completed_at: '2026-02-18T10:00:00Z', /* ... */ } as Task,
      { id: '2', completed_at: '2026-02-10T10:00:00Z', /* ... */ } as Task,
    ];
    const { result } = renderHook(() => useCompletedTasksInRange(tasks, 'week'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].id).toBe('1');
  });
  it('returns empty when no session for year', async () => {
    vi.mocked(AuthContext.useAuth).mockReturnValue({ session: null } as any);
    const { result } = renderHook(() => useCompletedTasksInRange([], 'year'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.tasks).toEqual([]);
  });
});
```

Requires careful mocking of Supabase and fetchCompletedTasksInRange. **Defer to Phase 3 if complex.** Simpler: test `getDateRangeForPeriod` (Task 2) and the filter logic in isolation.

---

## Phase 3: Web Components (0% → covered)

### Task 5: web/components/SegmentPicker.test.tsx

**Files:**
- Create: `tests/unit/web/components/SegmentPicker.test.tsx`

**Step 1: Write tests**

```typescript
import { render, screen, userEvent } from '@testing-library/react';
import { SegmentPicker } from '@/components/SegmentPicker';

const options = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

describe('SegmentPicker', () => {
  it('renders all options', () => {
    render(<SegmentPicker options={options} value="week" onChange={() => {}} />);
    expect(screen.getByText('Week')).toBeInTheDocument();
    expect(screen.getByText('Month')).toBeInTheDocument();
    expect(screen.getByText('Year')).toBeInTheDocument();
  });
  it('calls onChange when option is clicked', async () => {
    const onChange = vi.fn();
    render(<SegmentPicker options={options} value="week" onChange={onChange} />);
    await userEvent.click(screen.getByText('Month'));
    expect(onChange).toHaveBeenCalledWith('month');
  });
});
```

**Step 2:** Run `npm run test:web` — expected PASS

**Step 3:** Commit: `test: add SegmentPicker component tests`

---

### Task 6: web/components/CollapsibleAllTimeStats.test.tsx

**Files:**
- Read: `web/components/CollapsibleAllTimeStats.tsx` for props/behavior
- Create: `tests/unit/web/components/CollapsibleAllTimeStats.test.tsx`

Test: renders collapsed by default, expands on click, shows stats when expanded.

---

### Task 7: web/components/TaskFormFields.test.tsx

**Files:**
- Read: `web/components/TaskFormFields.tsx` for props
- Create: `tests/unit/web/components/TaskFormFields.test.tsx`

Test: renders title/description inputs, hours/minutes/seconds, calls onChange handlers. Mock or minimal props.

---

## Phase 4: Mobile Components (0% → covered)

### Task 8: mobile/components/SegmentPicker.test.tsx

**Files:**
- Create: `tests/unit/mobile/components/SegmentPicker.test.tsx`

Same pattern as web: render options, call onChange on press. Use `@testing-library/react-native`.

---

### Task 9: mobile/components/Loading.test.tsx

**Files:**
- Create: `tests/unit/mobile/components/Loading.test.tsx`

```typescript
import { render } from '@testing-library/react-native';
import Loading from '@/components/Loading';

describe('Loading', () => {
  it('renders ActivityIndicator', () => {
    const { UNSAFE_getByType } = render(<Loading />);
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  });
});
```

Or use `getByTestId` if you add one. Simpler: `expect(toJSON()).toMatchSnapshot()` for presentational only.

---

### Task 10: mobile/components/FilterBar.test.tsx (mobile)

**Files:**
- Read: `mobile/components/FilterBar.tsx` — compare to web FilterBar
- Create: `tests/unit/mobile/components/FilterBar.test.tsx`

Mirror web FilterBar tests: render sort dropdown, filter button, onTagToggle, onClearFilters.

---

### Task 11: mobile/components/MilestoneCallouts.test.tsx

**Files:**
- Create: `tests/unit/mobile/components/MilestoneCallouts.test.tsx`

Web has MilestoneCallouts tests. Mobile version may share logic — replicate web test structure for mobile component.

---

### Task 12: mobile/components/GoalCards.test.tsx

**Files:**
- Create: `tests/unit/mobile/components/GoalCards.test.tsx`

Mirror web GoalCards tests: loading, empty state, render goals, deactivate callback.

---

## Phase 5: Fill Gaps in Existing Tests

### Task 13: FilterBar (web) — improve branch coverage

**Files:**
- Modify: `tests/unit/web/components/FilterBar.test.tsx`
- Target: Uncovered lines 67, 83, 112-129

Add tests for: active filter badge when tags selected, sort dropdown options interaction, panel close behavior.

---

### Task 14: GoalCards (web) — lines 10-13

**Files:**
- Modify: `tests/unit/web/components/GoalCards.test.tsx`

Add test for edge case that hits lines 10-13 (e.g. empty goals with specific loading state).

---

### Task 15: TaskCard (web) — lines 45, 150

**Files:**
- Modify: `tests/unit/web/components/TaskCard.test.tsx`

Add tests that exercise the uncovered branches (e.g. different status combinations, callback paths).

---

## Phase 6: Shared Utils (0% coverage)

### Task 16: shared/utils/dateRange.ts

Same as Task 2 — covered there.

---

### Task 17: shared/utils/weeklyDigest.test.ts (optional)

**Files:**
- Read: `shared/utils/weeklyDigest.ts`
- Create: `tests/unit/shared/utils/weeklyDigest.test.ts`

If weeklyDigest has pure functions, add tests. If it’s mostly formatting, lower priority.

---

## Summary & Execution Order

| Priority | Task | Effort | Impact |
|----------|------|--------|--------|
| P0 | Task 1: authErrors | Low | High (mobile 0%→100%) |
| P0 | Task 2: dateRange | Low | High (shared) |
| P1 | Task 5: web SegmentPicker | Low | Medium |
| P1 | Task 8: mobile SegmentPicker | Low | Medium |
| P1 | Task 9: mobile Loading | Low | Low |
| P2 | Task 6: CollapsibleAllTimeStats | Medium | Medium |
| P2 | Task 10: mobile FilterBar | Medium | High |
| P2 | Task 11: mobile MilestoneCallouts | Medium | Medium |
| P2 | Task 12: mobile GoalCards | Medium | High |
| P3 | Tasks 13-15: gap filling | Low | Incremental |
| P4 | Task 4: useCompletedTasksInRange | High | Medium (defer) |
| P4 | Task 7: TaskFormFields | Medium | Medium |

**Recommended first batch:** Tasks 1, 2, 5, 8, 9 (5 tasks, ~30 min).

---

## Verification

After each task:

```bash
npm run test:all
```

Target: no regressions, coverage report shows improvement for modified files.

---

## Execution Options

**1. Subagent-Driven (this session)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Parallel Session (separate)** — Open a new session with executing-plans, batch execution with checkpoints.

**Which approach?**
