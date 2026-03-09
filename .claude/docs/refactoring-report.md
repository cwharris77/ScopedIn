# ScopedIn Refactoring Opportunities Report

**Generated:** 2025-03-09  
**Target directories:** `mobile/components/`, `web/components/`, `shared/hooks/`, `shared/utils/`

---

## 1. Duplication

### 1.1 `formatGoalLabel` — mobile & web GoalCards

| Location | Lines |
|----------|-------|
| `mobile/components/GoalCards.tsx` | 7–15 |
| `web/components/GoalCards.tsx` | 6–14 |

**Issue:** Identical pure function duplicated in both packages.

**Recommendation:** Extract to `shared/utils/goals.ts`:

```ts
export function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') return `${goal.target_value}% accuracy`;
  if (goal.type === 'cadence') return `${goal.target_value} tasks/week`;
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}
```

**Priority:** High

---

### 1.2 `formatMilestoneType` — mobile & web MilestoneCallouts

| Location | Lines |
|----------|-------|
| `mobile/components/MilestoneCallouts.tsx` | 7–13 |
| `web/components/MilestoneCallouts.tsx` | 6–12 |

**Issue:** Identical pure function duplicated in both packages.

**Recommendation:** Extract to `shared/utils/milestones.ts`:

```ts
export function formatMilestoneType(type: string): string {
  const m = type.match(/first_(\d+)_accuracy/);
  if (m) return `First time you hit ${m[1]}% accuracy!`;
  const m2 = type.match(/first_(\d+)_tasks_week/);
  if (m2) return `First time you completed ${m2[1]} tasks in a week!`;
  return type.replace(/_/g, ' ');
}
```

**Priority:** High

---

### 1.3 FilterBar derived state — mobile & web

| Location | Lines |
|----------|-------|
| `mobile/components/FilterBar.tsx` | 77–89 |
| `web/components/FilterBar.tsx` | 45–57 |

**Issue:** Same logic for `hasActiveFilters`, `activeProjects`, `activeTags`, and `handleClearAll` duplicated.

**Recommendation:** Extract to `shared/utils/filterBar.ts`:

```ts
export function getFilterBarDerivedState(
  searchQuery: string,
  selectedTagIds: Set<string>,
  selectedProjectIds: Set<string>,
  selectedPriorities: Set<TaskPriorityName>,
  projects: Project[],
  tags: Tag[]
) {
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedProjectIds.size > 0 ||
    selectedTagIds.size > 0 ||
    selectedPriorities.size > 0;
  const activeProjects = projects.filter((p) => selectedProjectIds.has(p.id));
  const activeTags = tags.filter((t) => selectedTagIds.has(t.id));
  return { hasActiveFilters, activeProjects, activeTags };
}
```

Both FilterBars import and use this. `handleClearAll` remains in components (calls `onClearFilters` + closes popover).

**Priority:** Medium

---

### 1.4 All-time stats computation — mobile & web CollapsibleAllTimeStats

| Location | Lines |
|----------|-------|
| `mobile/components/CollapsibleAllTimeStats.tsx` | 20–29 |
| `web/components/CollapsibleAllTimeStats.tsx` | 15–25 |

**Issue:** Identical logic for `completedCount`, `totalSeconds`, and `accuracy` from completed tasks.

**Recommendation:** Extract to `shared/utils/allTimeStats.ts`:

```ts
export interface AllTimeStats {
  completedCount: number;
  totalSeconds: number;
  accuracy: number;
}

export function getAllTimeStats(completedTasks: TaskForAccuracy[]): AllTimeStats {
  const completedCount = completedTasks.length;
  const totalSeconds = Math.floor(
    completedTasks.reduce((sum, t) => {
      const actual = Number(t.actual_seconds) || 0;
      const estimated = (Number(t.estimated_minutes) || 0) * 60;
      return sum + (actual > 0 ? actual : estimated);
    }, 0)
  );
  const accuracy = calculatePerTaskAccuracy(completedTasks);
  return { completedCount, totalSeconds, accuracy };
}
```

**Priority:** High

---

### 1.5 Project dropdown — AddTaskModal & EditTaskContent (web)

| Location | Lines |
|----------|-------|
| `web/components/AddTaskModal.tsx` | 154–216 |
| `web/components/EditTaskContent.tsx` | 212–278 |

**Issue:** Nearly identical project picker UI (button, dropdown, "No project" option, project list with color dots).

**Recommendation:** Extract `ProjectPicker` component in `web/components/ProjectPicker.tsx`:

```tsx
interface ProjectPickerProps {
  projects: Project[];
  value: string | null;
  onChange: (projectId: string | null) => void;
  label?: string;
}
```

Use in both AddTaskModal and EditTaskContent.

**Priority:** High

---

### 1.6 QueryProvider — mobile & web

| Location | Lines |
|----------|-------|
| `mobile/components/QueryProvider.tsx` | 1–16 |
| `web/components/QueryProvider.tsx` | 1–18 |

**Issue:** Identical implementation except web has `'use client'`.

**Recommendation:** Create `shared/components/QueryProvider.tsx` with platform-agnostic logic. Mobile and web wrap with `'use client'` if needed, or use a single shared component that both import. Requires ensuring shared has no React Native / DOM-specific deps.

**Priority:** Low

---

### 1.7 SegmentPicker types — mobile & web

| Location | Lines |
|----------|-------|
| `mobile/components/SegmentPicker.tsx` | 9–18 |
| `web/components/SegmentPicker.tsx` | 5–15 |

**Issue:** `SegmentOption<T>` and `SegmentPickerProps<T>` duplicated. UI differs (RN vs DOM) but types are identical.

**Recommendation:** Add `shared/types/segmentPicker.ts` with `SegmentOption<T>` and `SegmentPickerProps<T>`. Both components import from shared.

**Priority:** Low

---

## 2. Mixed Concerns

### 2.1 AddTaskModal — data fetching + form state + presentation

| Location | Lines |
|----------|-------|
| `web/components/AddTaskModal.tsx` | 39–61, 64–95 |

**Issue:** Component fetches tags/projects in `useEffect`, holds 15+ `useState` values, validates with Zod, and renders form. Data fetching and form logic mixed with presentation.

**Recommendation:**
- Extract `useAddTaskForm()` hook: form state, validation, submit handler.
- Extract `useTaskFormData()` hook: fetch tags + projects (or use existing `useTags` / `useProjects`).
- AddTaskModal becomes a thin wrapper: `const form = useAddTaskForm(...); const { tags, projects } = useTags/useProjects(); return <form>...</form>`.

**Priority:** High

---

### 2.2 EditTaskContent — data fetching + form state + presentation

| Location | Lines |
|----------|-------|
| `web/components/EditTaskContent.tsx` | 51–96, 100–154 |

**Issue:** Fetches task, tags, projects, task_tags in one `fetchTask` callback. 20+ `useState` values. Form logic and DB updates inline.

**Recommendation:**
- Extract `useEditTask(id)` hook: fetch task + tags + projects + task_tags, return `{ task, tags, projects, selectedTagIds, loading, save, ... }`.
- Extract form state into hook or keep in component but separate from fetch logic.
- EditTaskContent focuses on layout and wiring.

**Priority:** High

---

### 2.3 TasksPageContent — filtering, sorting, and handlers

| Location | Lines |
|----------|-------|
| `web/components/TasksPageContent.tsx` | 82–96, 117–184 |

**Issue:** `filterTasks`, `handleTagToggle`, `handleProjectToggle`, `handlePriorityToggle`, `handleClearFilters`, `handleCompleteClick`, etc. all inline. Filter/sort logic could live in a hook.

**Recommendation:** Extract `useTaskFilters(tasks, tagsByTaskId)` returning `{ activeTasks, completedTasks, filterState, handlers }`. TasksPageContent uses the hook and passes props to TasksListView.

**Priority:** Medium

---

### 2.4 ViewTaskContent — data + layout

| Location | Lines |
|----------|-------|
| `web/components/ViewTaskContent.tsx` | 80–373 |

**Issue:** Uses `useViewTask` (good) but component is 370+ lines with many inline sections. Logic like `efficiency`, `dueUrgency`, `completionQuality`, `completionStory` computed inline.

**Recommendation:** Move efficiency/urgency/quality computations into `useViewTask` or a small `useTaskDetail(task)` hook. Split layout into subcomponents: `TaskDetailHeader`, `TaskDetailMeta`, `TaskDetailTimePanel`, `TaskDetailDates`, `TaskDetailWorkLog`, `TaskDetailActions`.

**Priority:** Medium

---

## 3. Non-Atomic Components

### 3.1 ViewTaskContent — large monolithic component

| Location | Lines |
|----------|-------|
| `web/components/ViewTaskContent.tsx` | 1–373 |

**Issue:** Single 370+ line component with many distinct sections (header, due date pill, meta row, description, time efficiency, dates, work log, sibling tasks, actions).

**Recommendation:** Split into:
- `TaskDetailHeader` (title, priority, back/edit)
- `TaskDetailDuePill` (due date with urgency)
- `TaskDetailMetaRow` (project, tags, running badge)
- `TaskDetailDescription`
- `TaskDetailTimePanel` (elapsed, bar, completion story)
- `TaskDetailDates` (created, updated, completed)
- `TaskDetailWorkLog`
- `TaskDetailSiblingTasks`
- `TaskDetailActions`

**Priority:** High

---

### 3.2 TasksListView (mobile) — header + filter + list + empty states

| Location | Lines |
|----------|-------|
| `mobile/components/TasksListView.tsx` | 1–358 |

**Issue:** 358 lines. Contains header (title, view toggle), FilterBar, FlatList, empty states, filtered empty, section headers. Could be split.

**Recommendation:**
- Extract `TasksListHeader` (title, view toggle).
- Extract `TasksListEmptyState` (offline vs empty vs filtered).
- Keep TasksListView as orchestrator.

**Priority:** Medium

---

### 3.3 TaskFormFields — many sections

| Location | Lines |
|----------|-------|
| `web/components/TaskFormFields.tsx` | 1–288 |

**Issue:** Tags, Priority, Duration, Elapsed Time sections in one component. Each could be a subcomponent.

**Recommendation:** Split into `TaskFormFields.Tags`, `TaskFormFields.Priority`, `TaskFormFields.Duration`, `TaskFormFields.ElapsedTime` with shared context or compound component pattern. Reduces prop drilling and improves testability.

**Priority:** Medium

---

## 4. Boolean Prop Proliferation

### 4.1 TaskFormFields — optional props and mode flags

| Location | Lines |
|----------|-------|
| `web/components/TaskFormFields.tsx` | 22–30 |

**Issue:** `showElapsedTime`, `defaultMinutesPlaceholder`, optional `secondsStr`/`onSecondsChange`, optional `actualHoursStr`/`actualMinutesStr`/`actualSecondsStr` and their change handlers. Many optional props to support add vs edit modes.

**Recommendation:** Use composition per `vercel-composition-patterns`:
- `<TaskFormFields>` with `<TaskFormFields.Tags>`, `<TaskFormFields.Priority>`, `<TaskFormFields.Duration>`, `<TaskFormFields.ElapsedTime>`.
- Add-task uses Tags + Priority + Duration.
- Edit-task uses all four.
- No `showElapsedTime` boolean; parent composes the sections it needs.

**Priority:** Medium

---

### 4.2 TaskCardActions — hideTimerControls

| Location | Lines |
|----------|-------|
| `mobile/components/TaskCard/TaskCardActions.tsx` | 16, 28 |

**Issue:** Single boolean `hideTimerControls` to show/hide Start/Pause. Could grow if more variants are added.

**Recommendation:** Consider composition: `<TaskCardActions.TimerControls>`, `<TaskCardActions.CompleteButton>`. Parent composes as needed. Low priority if this is the only variant.

**Priority:** Low

---

## 5. Business Logic in Components

### 5.1 Web TaskCard — elapsed time calculation

| Location | Lines |
|----------|-------|
| `web/components/TaskCard.tsx` | 40–56 |

**Issue:** `useEffect` + `setInterval` + inline `elapsed` calculation. Mobile uses `getElapsedSeconds` from `@shared/utils/time`.

**Recommendation:** Use `getElapsedSeconds` from shared utils. Add `useElapsedSeconds(task)` hook that returns live-updating elapsed when task is running (uses `getElapsedSecondsWithNow` + `useNow` or similar). Web TaskCard uses the hook instead of duplicating logic.

**Priority:** High

---

### 5.2 formatDate in ViewTaskContent

| Location | Lines |
|----------|-------|
| `web/components/ViewTaskContent.tsx` | 66–73 |

**Issue:** `formatDate(iso)` defined inline. Generic date formatting belongs in utils.

**Recommendation:** Add to `shared/utils/time.ts` or `shared/utils/date.ts`:

```ts
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
```

**Priority:** Low

---

### 5.3 Duration validation (totalHours > 10)

| Location | Lines |
|----------|-------|
| `web/components/AddTaskModal.tsx` | 97–100 |
| `web/components/TaskFormFields.tsx` | 209–221 |
| `web/components/EditTaskContent.tsx` | 97–98 |

**Issue:** `totalHours > 10` or `estimated_minutes / 60 > 10` checked in multiple places. Validation message "10 is the max value" duplicated.

**Recommendation:** Add `shared/utils/taskForm.ts`:

```ts
export const MAX_ESTIMATE_HOURS = 10;
export function isDurationOverMax(hoursStr: string, minutesStr: string, secondsStr: string): boolean;
export const DURATION_MAX_MESSAGE = '10 is the max value. Consider breaking this into smaller tasks.';
```

**Priority:** Low

---

### 5.4 analytics.tsx — totalTime computation

| Location | Lines |
|----------|-------|
| `mobile/app/(tabs)/analytics.tsx` | 124–128 |

**Issue:** Same `completedTasks.reduce` pattern as CollapsibleAllTimeStats. Should use shared util.

**Recommendation:** Use `getAllTimeStats` (from 1.4) or a smaller `getTotalSecondsFromTasks(completedTasks)` in shared utils. Reuse in analytics, CollapsibleAllTimeStats, and any future stats views.

**Priority:** Medium

---

## Summary by Priority

| Priority | Count | Focus |
|----------|-------|-------|
| High | 10 | Duplication (formatGoalLabel, formatMilestoneType, all-time stats, project dropdown), mixed concerns (AddTaskModal, EditTaskContent), non-atomic (ViewTaskContent), business logic (web TaskCard elapsed) |
| Medium | 8 | FilterBar derived state, TasksPageContent filters, ViewTaskContent split, TasksListView split, TaskFormFields composition, analytics totalTime |
| Low | 5 | QueryProvider, SegmentPicker types, TaskCardActions, formatDate, duration validation |

---

## Essential Files for Understanding

- `shared/utils/time.ts` — elapsed, display formatting, efficiency
- `shared/utils/accuracy.ts` — per-task accuracy
- `shared/utils/weeklyDigest.ts` — weekly stats
- `shared/utils/taskFilters.ts` — filter by priority
- `shared/utils/taskSearch.ts` — search
- `shared/utils/taskSort.ts` — sort options
- `web/components/TaskFormFields.tsx` — form field composition
- `mobile/components/TaskCard/index.tsx` — composed TaskCard structure
- `web/hooks/useViewTask.ts` — view task data
- `shared/hooks/useTasks.tsx` — task CRUD (web)
- `mobile/contexts/TasksContext.tsx` — task context (mobile)
