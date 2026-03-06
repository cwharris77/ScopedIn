# Android Widget Redesign — Design

**Date:** 2026-03-06
**Status:** Approved, ready for implementation planning

---

## Problem

The current widget has three issues:
1. Looks too plain/generic — no visual hierarchy, text-only buttons, no color
2. Idle state is useless — "Tap to start tracking" provides no actionable info
3. Missing elapsed time — can't tell how long you've been on a task

---

## Design: "Focus Card"

### Running State

Layout (top to bottom):

| Element | Detail |
|---------|--------|
| Priority accent bar | 4px vertical strip on left edge, full widget height, color-coded: green (low), amber (medium), red (high) |
| Header row | Priority dot + project name — small, secondary text (#9ca3af) |
| Elapsed time (hero) | H:MM format, large (~24px), teal (#087f8c), monospace |
| Task name | White, 16px, 2-line max |
| Footer buttons | Pause (card bg) | Done (teal) — icon + text label |

Elapsed time is a static snapshot, updated each time the app opens or a widget button is pressed. Live ticking requires a background service and is out of scope.

### Idle State

Shows the next suggested task rather than a generic prompt.

| Element | Detail |
|---------|--------|
| Label | "Up next" — small, all-caps, secondary color |
| Task name | White, 2-line max |
| Priority dot + project name | Same as running state header row |
| Button | "Open App" — opens app |

If no tasks exist: "Nothing queued — tap to add one."

Priority accent bar is still shown in idle state, using the next task's priority color. Falls back to teal if no next task.

---

## Data Model Changes

### WidgetTaskState (existing)

Add two fields:
- `elapsedSeconds: number` — snapshot at time of last app open / widget button press
- `startedAt: string` — ISO timestamp of when task was started

### New: WidgetNextTaskState

Stored at `@scopedin/widget_next_task` in AsyncStorage.

```ts
type WidgetNextTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  projectName?: string;
} | null;
```

Written by `useWidgetTaskSync` when the app opens, using the highest-priority non-completed task (due-today tasks preferred).

---

## Visual Design

- Flat dark aesthetic — no gradients, no shadows, consistent with app
- Priority colors: low #10b981 (green), medium #f59e0b (amber), high #EF4444 (red)
- Teal fallback #087f8c when no priority
- Background: #181922, card: #1f2937

---

## Files to Touch

| File | Change |
|------|--------|
| `mobile/widgets/widgetState.ts` | Add `elapsedSeconds`, `startedAt` to `WidgetTaskState`; add `WidgetNextTaskState` type + get/set functions |
| `mobile/widgets/TaskWidget.tsx` | Rewrite layout: accent bar, elapsed hero, priority dot, icon buttons, idle "Up next" state |
| `mobile/hooks/useWidgetTaskSync.tsx` | Write next-task suggestion to AsyncStorage on app open; write elapsed snapshot on task start/pause |

No new dependencies required.
