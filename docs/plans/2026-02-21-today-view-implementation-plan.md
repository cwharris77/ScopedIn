# Today/All View Implementation Plan (Ticket 2)

> **For Claude:** Use subagent-driven-development. Depends on Ticket 1 (due dates) merged.

**Goal:** Add [Today | All] view segment to Tasks on web and mobile. Today shows tasks due today, overdue, or in progress.

**Architecture:** Add view segment (Today | All) at top of Tasks screen. When "Today" selected, filter tasks: `due_date` is today (local), or `due_date` is before today (overdue), or `status === 'running'`. FilterBar and sorting apply within the active view.

**Tech Stack:** React, React Native, existing FilterBar and task list components

---

## Task 1: Shared utility — is task in "Today" view

**Files:**
- Create: `shared/utils/todayView.ts` (or add to existing utils)

**Requirements:**
- `isTaskInTodayView(task: Task): boolean`
- Returns true if: task has `due_date` and it's today (user's local date) OR before today (overdue) OR `status === 'running'`.
- Use timezone-aware date comparison: compare `due_date` date part to "today" in local timezone.

```ts
// Example logic (adjust to match Task type):
// - status === 'running' => true
// - due_date: parse as Date, getDate/getMonth/getFullYear vs today
// - if due_date is before today => overdue => true
```

---

## Task 2: Mobile Tasks — add view segment

**Files:**
- Modify: `mobile/app/(tabs)/index.tsx` (HomeScreen)
- Reference: `mobile/app/(tabs)/projects.tsx` (segment styling: `segmentRow`, `segmentButton`, `segmentButtonActive`, `segmentText`, `segmentTextActive`)

**Requirements:**
- Add state `viewMode: 'today' | 'all'`.
- Add segment row above FilterBar: [Today] [All]. Match Manage tab's segment styling.
- Filter `processedTasks` by view: when `viewMode === 'today'`, keep only tasks where `isTaskInTodayView(task)`.
- Empty state for Today: "Nothing due today. Add a due date to prioritize."
- FilterBar (sort, project, tags) applies to the filtered list (Today or All).

---

## Task 3: Web Tasks — add view segment

**Files:**
- Modify: `web/components/TasksPageContent.tsx`
- Reference: `mobile/app/(tabs)/projects.tsx` for segment pattern; web Manage will have similar (Ticket 3)

**Requirements:**
- Add state `viewMode: 'today' | 'all'`.
- Add segment UI (buttons or pill toggle) at top: Today | All.
- Filter tasks by view: when `viewMode === 'today'`, keep only `isTaskInTodayView(task)`.
- Empty state for Today: "Nothing due today. Add a due date to prioritize."
- Apply existing filters (project, tags, sort) within the view.

---

## Verification

- Today view: only shows tasks due today, overdue, or running.
- All view: shows all tasks (current behavior).
- Switching views updates list immediately.
- Empty Today state displays when no matching tasks.
- FilterBar filters work correctly in both views.
