# Android Widget Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Redesign the Android home screen widget with elapsed time display, a priority accent bar, and a useful idle state that shows the next suggested task.

**Architecture:** Three files change: `widgetState.ts` gains new fields and a second AsyncStorage key for the next-task suggestion; `TaskWidget.tsx` is rewritten with the new layout; `useWidgetTaskSync.tsx` gains a `syncNextTask` function called from TasksContext on app load. No new dependencies.

**Tech Stack:** react-native-android-widget, AsyncStorage, React Native (FlexWidget/TextWidget)

---

### Task 1: Extend WidgetTaskState and add WidgetNextTaskState

**Files:**
- Modify: `mobile/widgets/widgetState.ts`

No tests needed — pure data/storage utility, tested implicitly by Task 3.

**Step 1: Read the file**

Read `mobile/widgets/widgetState.ts` in full before editing.

**Step 2: Add `elapsedSeconds` and `startedAt` to `WidgetTaskState`**

Replace the type definition (currently lines 10–16) with:

```ts
export type WidgetTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  estimatedMinutes?: number;
  projectName?: string;
  elapsedSeconds: number;
  startedAt: string; // ISO timestamp
} | null;
```

**Step 3: Add WidgetNextTaskState type and storage functions**

Append to the bottom of `mobile/widgets/widgetState.ts`:

```ts
const WIDGET_NEXT_TASK_KEY = '@scopedin/widget_next_task';

export type WidgetNextTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  projectName?: string;
} | null;

export async function getWidgetNextTaskState(): Promise<WidgetNextTaskState> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_NEXT_TASK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetNextTaskState;
  } catch {
    return null;
  }
}

export async function setWidgetNextTaskState(state: WidgetNextTaskState): Promise<void> {
  try {
    if (state === null) {
      await AsyncStorage.removeItem(WIDGET_NEXT_TASK_KEY);
    } else {
      await AsyncStorage.setItem(WIDGET_NEXT_TASK_KEY, JSON.stringify(state));
    }
  } catch (e) {
    console.warn('Failed to persist widget next task state:', e);
  }
}
```

**Step 4: Commit**

```bash
git add mobile/widgets/widgetState.ts
git commit -m "feat: extend widget state with elapsedSeconds, startedAt, and next-task state"
```

---

### Task 2: Rewrite TaskWidget.tsx

**Files:**
- Modify: `mobile/widgets/TaskWidget.tsx`

No unit tests — widget rendering is visual; test by building and placing the widget on device.

**Step 1: Read the file**

Read `mobile/widgets/TaskWidget.tsx` in full before editing.

**Step 2: Add helper to format elapsed seconds**

Add this before the component:

```ts
function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}
```

**Step 3: Add priority color helper**

```ts
const PRIORITY_COLORS = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#EF4444',
};

function priorityColor(priority?: 'low' | 'medium' | 'high'): string {
  return priority ? PRIORITY_COLORS[priority] : COLORS.primary;
}
```

**Step 4: Update the props type to accept nextTask**

```ts
import type { WidgetTaskState, WidgetNextTaskState } from './widgetState';

export type TaskWidgetProps = {
  state: WidgetTaskState;
  nextTask: WidgetNextTaskState;
};
```

**Step 5: Rewrite the component**

Replace the full component body with:

```tsx
export function TaskWidget({ state, nextTask }: TaskWidgetProps) {
  const running = state != null;
  const accentColor = running ? priorityColor(state.priority) : priorityColor(nextTask?.priority);

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={
        {
          flex: 1,
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: COLORS.background,
          borderRadius: 16,
          flexDirection: 'row',
          overflow: 'hidden',
        } as any
      }>
      {/* Left accent bar */}
      <FlexWidget
        style={
          {
            width: 4,
            height: 'match_parent',
            backgroundColor: accentColor,
          } as any
        }
      />

      {/* Main content */}
      <FlexWidget
        style={
          {
            flex: 1,
            padding: 14,
            flexDirection: 'column',
            justifyContent: 'space-between',
          } as any
        }>
        {running ? (
          <>
            {/* Header: priority dot + project */}
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' } as any}>
              <FlexWidget
                style={
                  {
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: accentColor,
                    marginRight: 6,
                  } as any
                }
              />
              <TextWidget
                text={[state.priority, state.projectName].filter(Boolean).join(' · ')}
                style={{ fontSize: 11, color: COLORS.textSecondary } as any}
              />
            </FlexWidget>

            {/* Elapsed time hero */}
            <TextWidget
              text={formatElapsed(state.elapsedSeconds)}
              style={{ fontSize: 26, color: COLORS.primary, marginTop: 4 } as any}
            />

            {/* Task name */}
            <TextWidget
              text={state.taskName}
              style={{ fontSize: 14, color: COLORS.text, maxLines: 2, marginTop: 2 } as any}
            />

            {/* Buttons */}
            <FlexWidget
              style={{ flexDirection: 'row', marginTop: 10, gap: 8 } as any}>
              <FlexWidget
                clickAction="PAUSE_TASK"
                clickActionData={{ taskId: state.taskId }}
                style={
                  {
                    flex: 1,
                    backgroundColor: COLORS.backgroundCard,
                    borderRadius: 8,
                    padding: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                  } as any
                }>
                <TextWidget text="⏸ Pause" style={{ fontSize: 13, color: COLORS.text } as any} />
              </FlexWidget>
              <FlexWidget
                clickAction="COMPLETE_TASK"
                clickActionData={{ taskId: state.taskId }}
                style={
                  {
                    flex: 1,
                    backgroundColor: COLORS.primary,
                    borderRadius: 8,
                    padding: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                  } as any
                }>
                <TextWidget text="✓ Done" style={{ fontSize: 13, color: COLORS.text } as any} />
              </FlexWidget>
            </FlexWidget>
          </>
        ) : (
          <>
            {/* Idle: Up next label */}
            <TextWidget
              text="UP NEXT"
              style={{ fontSize: 10, color: COLORS.textSecondary, letterSpacing: 1 } as any}
            />

            {nextTask ? (
              <>
                {/* Header: priority dot + project */}
                <FlexWidget
                  style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 } as any}>
                  <FlexWidget
                    style={
                      {
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: accentColor,
                        marginRight: 6,
                      } as any
                    }
                  />
                  <TextWidget
                    text={[nextTask.priority, nextTask.projectName].filter(Boolean).join(' · ')}
                    style={{ fontSize: 11, color: COLORS.textSecondary } as any}
                  />
                </FlexWidget>

                {/* Task name */}
                <TextWidget
                  text={nextTask.taskName}
                  style={{ fontSize: 15, color: COLORS.text, maxLines: 2, marginTop: 4 } as any}
                />
              </>
            ) : (
              <TextWidget
                text="Nothing queued"
                style={{ fontSize: 15, color: COLORS.textSecondary, marginTop: 6 } as any}
              />
            )}

            {/* Open App button */}
            <FlexWidget
              style={{ marginTop: 10 } as any}>
              <FlexWidget
                clickAction="OPEN_APP"
                style={
                  {
                    backgroundColor: COLORS.backgroundCard,
                    borderRadius: 8,
                    padding: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                  } as any
                }>
                <TextWidget
                  text="Open App"
                  style={{ fontSize: 13, color: COLORS.text } as any}
                />
              </FlexWidget>
            </FlexWidget>
          </>
        )}
      </FlexWidget>
    </FlexWidget>
  );
}
```

**Step 6: Commit**

```bash
git add mobile/widgets/TaskWidget.tsx
git commit -m "feat: redesign TaskWidget with elapsed time, priority accent bar, and idle next-task state"
```

---

### Task 3: Update useWidgetTaskSync to sync next task and elapsed time

**Files:**
- Modify: `mobile/hooks/useWidgetTaskSync.tsx`

**Step 1: Read the file**

Read `mobile/hooks/useWidgetTaskSync.tsx` in full.

**Step 2: Rewrite the hook**

The hook needs two functions:
- `updateWidget(state)` — existing behavior + now passes `nextTask` to render
- `syncNextTask(tasks)` — picks best next task from the task list and writes it to AsyncStorage

```tsx
/**
 * Syncs the active running task and next-task suggestion to widget state.
 * Called from TasksContext when task state changes or tasks load.
 */

import { useCallback } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TaskWidget } from '@/widgets/TaskWidget';
import {
  setWidgetTaskState,
  getWidgetNextTaskState,
  setWidgetNextTaskState,
  type WidgetNextTaskState,
} from '@/widgets/widgetState';

type Task = {
  id: string;
  name: string;
  priority?: number | null;
  project?: { name: string } | null;
  due_date?: string | null;
  status: string;
};

function pickNextTask(tasks: Task[]): WidgetNextTaskState {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = tasks.filter((t) => t.status !== 'completed' && t.status !== 'in_progress');

  if (candidates.length === 0) return null;

  // Prefer due today, then by priority descending
  const sorted = [...candidates].sort((a, b) => {
    const aDueToday = a.due_date?.slice(0, 10) === today ? 1 : 0;
    const bDueToday = b.due_date?.slice(0, 10) === today ? 1 : 0;
    if (bDueToday !== aDueToday) return bDueToday - aDueToday;
    return (b.priority ?? 5) - (a.priority ?? 5);
  });

  const t = sorted[0];
  const priorityName: 'low' | 'medium' | 'high' =
    t.priority === 1 ? 'low' : t.priority === 10 ? 'high' : 'medium';

  return {
    taskId: t.id,
    taskName: t.name,
    priority: t.priority != null ? priorityName : undefined,
    projectName: t.project?.name ?? undefined,
  };
}

export function useWidgetTaskSync() {
  const updateWidget = useCallback((state: Parameters<typeof setWidgetTaskState>[0]) => {
    if (Platform.OS !== 'android') return;

    setWidgetTaskState(state).then(async () => {
      const nextTask = await getWidgetNextTaskState();
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => <TaskWidget state={state} nextTask={nextTask} />,
      });
    });
  }, []);

  const syncNextTask = useCallback((tasks: Task[]) => {
    if (Platform.OS !== 'android') return;

    const next = pickNextTask(tasks);
    setWidgetNextTaskState(next).then(async () => {
      // Only trigger a widget re-render for next-task if no task is running
      // (running state is managed by updateWidget)
      const { getWidgetTaskState } = await import('@/widgets/widgetState');
      const activeState = await getWidgetTaskState();
      if (!activeState) {
        requestWidgetUpdate({
          widgetName: 'Task',
          renderWidget: () => <TaskWidget state={null} nextTask={next} />,
        });
      }
    });
  }, []);

  return { updateWidget, syncNextTask };
}
```

**Step 3: Commit**

```bash
git add mobile/hooks/useWidgetTaskSync.tsx
git commit -m "feat: add syncNextTask to useWidgetTaskSync for idle widget state"
```

---

### Task 4: Wire syncNextTask into TasksContext

**Files:**
- Modify: `mobile/contexts/TasksContext.tsx`

**Step 1: Read the file**

Read `mobile/contexts/TasksContext.tsx` in full.

**Step 2: Destructure syncNextTask from the hook**

```ts
const { updateWidget, syncNextTask } = useWidgetTaskSync();
```

**Step 3: Call syncNextTask when tasks load**

Find where `tasksValue.tasks` is available (it comes from `useTasksHook()`). Add a `useEffect` that fires when the task list changes:

```ts
import { useEffect } from 'react';

// Inside TasksProvider, after existing hooks:
useEffect(() => {
  if (tasksValue.tasks) {
    syncNextTask(tasksValue.tasks);
  }
}, [tasksValue.tasks, syncNextTask]);
```

**Step 4: Also pass `elapsedSeconds` and `startedAt` in `updateWidget` call inside `startTask`**

In the existing `updateWidget({...})` call inside `startTask` (around line 24), add the new fields:

```ts
updateWidget({
  taskId: task.id,
  taskName: task.name,
  priority: priorityName,
  estimatedMinutes: task.estimated_minutes ?? undefined,
  projectName: task.project?.name ?? undefined,
  elapsedSeconds: 0,
  startedAt: task.started_at,
});
```

Note: `task.project` may need to be checked against the actual type returned by `startTask`. Check the return type of `tasksValue.startTask` — if the task object doesn't include `project`, omit `projectName` for now.

**Step 5: Commit**

```bash
git add mobile/contexts/TasksContext.tsx
git commit -m "feat: wire syncNextTask into TasksContext and add elapsedSeconds/startedAt to widget state on start"
```

---

### Task 5: Fix taskWidgetTaskHandler to pass nextTask to render

**Files:**
- Modify: `mobile/widgets/taskWidgetTaskHandler.tsx`

**Step 1: Read the file**

Read `mobile/widgets/taskWidgetTaskHandler.tsx` in full.

**Step 2: Import and use getWidgetNextTaskState**

Update all `renderWidget` calls to also read and pass `nextTask`:

In `WIDGET_ADDED`/`WIDGET_UPDATE`:

```ts
case 'WIDGET_ADDED':
case 'WIDGET_UPDATE': {
  const [state, nextTask] = await Promise.all([
    getWidgetTaskState(),
    getWidgetNextTaskState(),
  ]);
  renderWidget(<TaskWidget state={state} nextTask={nextTask} />);
  break;
}
```

In `WIDGET_CLICK` after pause/complete (both branches), update `requestWidgetUpdate`:

```ts
const nextTask = await getWidgetNextTaskState();
requestWidgetUpdate({
  widgetName: WIDGET_NAME,
  renderWidget: () => <TaskWidget state={null} nextTask={nextTask} />,
});
```

**Step 3: Add the import**

```ts
import { getWidgetTaskState, getWidgetNextTaskState } from './widgetState';
```

**Step 4: Commit**

```bash
git add mobile/widgets/taskWidgetTaskHandler.tsx
git commit -m "feat: pass nextTask to TaskWidget in widget task handler"
```

---

### Task 6: Typecheck

**Step 1: Run typecheck**

```bash
npm run mobile:typecheck
```

Expected: no errors. Fix any type errors before continuing — common issues:
- `task.project` not on the return type of `startTask` (omit `projectName` from the widget state call if so)
- `elapsedSeconds` or `startedAt` missing where `WidgetTaskState` is constructed

**Step 2: Commit any fixes**

```bash
git add -p
git commit -m "fix: resolve typecheck errors from widget redesign"
```
