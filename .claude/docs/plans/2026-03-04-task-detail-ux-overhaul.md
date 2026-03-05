# Task Detail UX Overhaul Plan

**Goal:** Transform the view-task screens from data dumps into compelling, glanceable interfaces by surfacing estimated vs actual time as the hero visual, adding urgency indicators, and (in later phases) introducing task_sessions for session timelines and project context.

---

## OTA vs App Rebuild

| Phase | OTA Update | App Rebuild |
|-------|------------|-------------|
| 1. Time efficiency visual | Yes | No |
| 2. Overdue/urgency indicator | Yes | No |
| 3. Completion quality | Yes | No |
| 4. Time-to-completion story | Yes | No |
| 5. task_sessions table | Yes | No |
| 6. Session timeline | Yes | No |
| 7. Project sibling tasks | Yes | No |

**All phases in this plan are OTA-deliverable.** They involve only JavaScript/React changes, shared utils, and Supabase migrations. No new native dependencies, no `app.json` changes, and no native config changes.

**Would require an app rebuild if:** You later add a native charting library, change `expo-updates` config, bump `versionCode`/`CFBundleVersion` for a store release, or add permissions/plugins that touch native code.

---

## Context

The current `mobile/app/(screens)/view-task.tsx` and `web/components/ViewTaskContent.tsx` show elapsed and target time as two separate stat cards. The killer feature — estimated vs actual comparison — is buried. You already have:

- `shared/utils/time.ts` — `getPercentageStatus(actualMs, expectedMs)` returns `success | warning | danger` (teal/amber/red thresholds)
- `shared/utils/accuracy.ts` — batch accuracy; we need single-task completion quality text
- `shared/hooks/useTasks.tsx` — RPCs (`pause_task`, `complete_task`) for server-side elapsed time
- `TaskCardCompletedFooter` — "Over by X" / "Efficient: Ahead by X" pattern to extend

---

## Phase 1: Time Efficiency Visual (Highest Impact)

**Goal:** Replace the two stat cards (Elapsed | Target) with a hero visual: actual vs estimated as a progress indicator.

### Approach

- **Shared util:** Add `getTimeEfficiencyStatus(actualSeconds, estimatedMinutes)` in `shared/utils/time.ts` (or extend `getPercentageStatus`) — returns `success | warning | danger` and ratio for display.
- **Platform components:** `mobile/components/TimeEfficiencyBar.tsx`, `web/components/TimeEfficiencyBar.tsx` — shared utils in `shared/utils/`, platform-specific UI.

### Visual design

- **Horizontal bar** (recommended): Fill from 0 to `min(actual/estimated, 1.5)` capped for display; color by status. Works well on mobile and web.
- **Circular ring** (alternative): Same logic, SVG circle with stroke-dasharray. More striking but takes more space.
- **Color mapping:** teal (success) when under/at budget, amber (warning) at 100–125%, red (danger) over 125%. Use `Colors.success`, `Colors.warning`, `Colors.danger` (mobile) and `text-success`, `text-warning`, `text-danger` (web) per scopedin-brand-guidelines.

### Placement

- **Hero position:** Above or replace the current TIME section. Show: bar + "Xm used of Ym target" (or "X% of estimate" when running).
- **Live updates:** When `isRunning`, elapsed ticks every second — bar and label update. Reuse the existing `now` state / interval pattern from view-task.

### Files to touch

- `shared/utils/time.ts` — extend or add helpers
- `mobile/app/(screens)/view-task.tsx` — replace TIME section with `TimeEfficiencyBar`
- `web/components/ViewTaskContent.tsx` — same
- New: `mobile/components/TimeEfficiencyBar.tsx`, `web/components/TimeEfficiencyBar.tsx`

---

## Phase 2: Overdue / Urgency Indicator

**Goal:** Replace static "Due: Mar 4, 2026" with contextual text: "2 days overdue", "Due in 3 hours", "Due today".

### Approach

- **Shared util:** `shared/utils/date.ts` (or add to `time.ts`): `formatDueUrgency(dueDate: string | null, completedAt?: string | null): { text: string; status: 'overdue' | 'soon' | 'today' | 'future' | 'none' }`
- **Status mapping:** overdue → danger, soon (< 24h) → warning, today → primary/success, future → muted
- **Completed tasks:** If `completed_at` exists and `due_date` was before completion, show "Completed 2 days late" or "Completed on time" instead of raw date.

### Files to touch

- `shared/utils/date.ts` (new) or `shared/utils/time.ts`
- `mobile/app/(screens)/view-task.tsx` — DATES section, Due field
- `web/components/ViewTaskContent.tsx` — same

---

## Phase 3: Completion Quality (Existing Data)

**Goal:** For completed tasks, show "Finished 15% under estimate" or "Ran 2x over estimate" instead of raw elapsed vs target.

### Approach

- **Shared util:** `getCompletionQualityLabel(actualSeconds, estimatedMinutes): string` — returns human-readable sentence. Handle edge cases: no estimate → "No estimate set"; 0 actual → "Completed instantly".
- **Integration:** Show below or alongside the time efficiency bar when `isCompleted`. Can replace or augment the current variance display in `TaskCardCompletedFooter`-style copy.

### Files to touch

- `shared/utils/time.ts` or `shared/utils/accuracy.ts`
- `mobile/app/(screens)/view-task.tsx`
- `web/components/ViewTaskContent.tsx`
- Optionally: `TaskCardCompletedFooter` and `TaskCardInfoGrid` for consistency on list view

---

## Phase 4: Time-to-Completion Story (Existing Data)

**Goal:** For running tasks: "Started 2h ago · 65% of estimate used."

### Approach

- **Shared util:** `getTimeToCompletionStory(actualSeconds, estimatedMinutes, startedAt: string | null): string`
- **Display:** One line of contextual text, e.g. below the time bar when `isRunning`.

### Files to touch

- `shared/utils/time.ts`
- `mobile/app/(screens)/view-task.tsx`
- `web/components/ViewTaskContent.tsx`

---

## Phase 5: task_sessions Table + Migration

**Goal:** Track work sessions so we can show "Worked 20min this morning, 35min this afternoon" and make the timer resilient to app crashes.

### Schema

```sql
CREATE TABLE task_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  ended_at timestamptz  -- NULL if currently running
);

CREATE INDEX idx_task_sessions_task_id ON task_sessions(task_id);
CREATE INDEX idx_task_sessions_user_id ON task_sessions(user_id);
```

### RPC integration

- **start_task:** Insert `task_sessions` row with `started_at = now()`, `ended_at = NULL`. Keep existing task `started_at` for backward compatibility during migration.
- **pause_task / complete_task:** Find session with `ended_at IS NULL` for this task, set `ended_at = now()`. Continue updating `tasks.actual_seconds` from delta (existing behavior) — sessions are for display/analytics, not source of truth for total time yet.
- **Edge case:** If multiple sessions exist with `ended_at IS NULL` (e.g. client bug), update the most recent one.

### Migration strategy

- New migration: `supabase/migrations/YYYYMMDDHHMMSS_create_task_sessions.sql`
- Update `start_task`, `pause_task`, `complete_task` RPCs to also manage `task_sessions`
- Regenerate `supabase/database.types.ts` after migration

### Web consistency

- `web/hooks/useViewTask.ts` currently does direct Supabase updates for start/pause/complete. It should call the same RPCs as mobile (`supabase.rpc('start_task', ...)`) for consistency and to populate `task_sessions`. This is a separate refactor but should be done when integrating sessions.

---

## Phase 6: Session Timeline on Detail View

**Goal:** Show "Worked 20min this morning, 35min this afternoon" on the task detail screen.

### Approach

- **Data:** Fetch `task_sessions` for the task: `select * from task_sessions where task_id = ? order by started_at`.
- **Display:** List of sessions with `started_at` → `ended_at` duration, grouped by day or shown as a simple timeline. Use `secondsToDisplay` for duration.
- **Hook:** Extend `useViewTask` (web) or add `useTaskSessions(taskId)` to fetch sessions. Mobile uses `useTasks` + task from context; may need a separate query for sessions when viewing a task.

### Files to touch

- `shared/hooks/useTaskSessions.ts` (new) or extend `useViewTask`
- `mobile/app/(screens)/view-task.tsx` — new "SESSIONS" or "WORK LOG" section
- `web/components/ViewTaskContent.tsx` — same

---

## Phase 7: Project Sibling Tasks

**Goal:** Show other tasks in the same project (names + status chips) on the detail view.

### Approach

- **Data:** When `task.project_id` exists, fetch `tasks where project_id = ? and id != ?` with `select id, name, status`. Can add to `useViewTask` or a thin `useProjectSiblings(projectId, excludeTaskId)`.
- **Display:** Compact list of task names with status chips (Pending, Running, Completed). Tappable to navigate to that task's detail.
- **Limit:** Show top 5–8 to avoid clutter.

### Files to touch

- `web/hooks/useViewTask.ts` — add sibling fetch when `project_id` present
- `mobile/app/(screens)/view-task.tsx` — use `tasks` from context, filter `project_id === task.project_id && t.id !== task.id`, or add sibling fetch
- `web/components/ViewTaskContent.tsx` — render sibling list
- `mobile/app/(screens)/view-task.tsx` — same

**Note:** Mobile gets tasks from `useTasks()` which already has all user tasks. Filter in memory: `tasks.filter(t => t.project_id === task.project_id && t.id !== task.id)`. Web's `useViewTask` fetches a single task; add a second query for siblings when `project_id` exists.

---

## Future / Optional

- **subtasks:** `parent_task_id` self-referential FK on `tasks`. Enables breaking down complex tasks. Lower priority.
- **blocked_by:** `task_dependencies` join table. Useful once task volume grows.

---

## Suggested Implementation Order

| # | Phase | Depends on | Effort |
|---|-------|------------|--------|
| 1 | Time efficiency visual | — | Medium |
| 2 | Overdue/urgency indicator | — | Small |
| 3 | Completion quality | — | Small |
| 4 | Time-to-completion story | — | Small |
| 5 | task_sessions table | — | Medium |
| 6 | Session timeline | 5 | Medium |
| 7 | Project sibling tasks | — | Small |

Phases 1–4 and 7 use existing data. Phase 5–6 require the new table.

---

## Alternative Approaches (Where I'd Do It Differently)

1. **Bar vs ring:** I'd default to a **horizontal bar** for the time efficiency visual. It's more space-efficient on mobile, easier to implement without SVG libraries, and works in narrow layouts. A circular ring could be a web-only hero variant if desired.

2. **task_sessions and RPCs:** The web app's `useViewTask` uses direct `supabase.from('tasks').update(...)` for start/pause/complete. Mobile uses RPCs. Unifying on RPCs is important before task_sessions — otherwise web won't create session rows. Plan to refactor `useViewTask` to call `start_task`, `pause_task`, `complete_task` RPCs in Phase 5.

3. **Session timeline without task_sessions:** The "time-to-completion story" (Phase 4) — "Started X hours ago · Y% of estimate used" — uses only `started_at`, `actual_seconds`, `estimated_minutes`. That's valuable on its own and doesn't need task_sessions. The full "Worked 20min this morning, 35min this afternoon" timeline requires task_sessions.

4. **Accuracy util:** `shared/utils/accuracy.ts` has `calculatePerTaskAccuracy` for batches. For single-task completion quality, add `getCompletionQualityLabel` to `shared/utils/time.ts` to keep time-related display logic together, or create `shared/utils/taskDisplay.ts` for all "human-readable task summary" helpers.

5. **Colocation:** Per development-workflow, colocate tab/screen-specific code. `TimeEfficiencyBar` is used on both view-task screens (mobile + web), so it's shared. Consider `shared/components/` if we use a DOM-compatible approach (e.g. `react-native-web`), or separate mobile/web components in each app's components folder.
